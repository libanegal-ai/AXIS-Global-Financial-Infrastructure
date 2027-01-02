import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from './prisma.service';
type PaymentInput = { counterparty: string; amount: number; currency: string; reference?: string };
@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}
  async list(organizationId: string) {
    const data = await this.prisma.payment.findMany({ where: { organizationId }, orderBy: { createdAt: 'desc' }, take: 100 });
    return { mode: 'SIMULATED', data };
  }
  async approveSimulation(organizationId: string, actorId: string, paymentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findFirst({ where: { id: paymentId, organizationId } });
      if (!payment) throw new NotFoundException('Payment not found in this organization.');
      if (!payment.simulated) throw new ConflictException('Only sandbox payments can use simulated approval.');
      const changed = await tx.payment.updateMany({
        where: { id: paymentId, organizationId, simulated: true, status: { in: ['PENDING', 'UNDER_REVIEW'] } },
        data: { status: 'APPROVED' },
      });
      if (changed.count !== 1) throw new ConflictException('Only a pending or under-review sandbox payment can be approved.');
      const updated = await tx.payment.findFirst({ where: { id: paymentId, organizationId } });
      if (!updated) throw new NotFoundException('Payment disappeared during approval.');
      await tx.auditEvent.create({ data: {
        organizationId, actorId, action: 'PAYMENT_SIMULATED_APPROVED', resourceType: 'Payment',
        resourceId: paymentId, metadata: { reference: payment.reference, mode: 'SIMULATED' },
      } });
      return { ...updated, mode: 'SIMULATED' as const };
    });
  }

  async settleSimulation(organizationId: string, actorId: string, paymentId: string) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findFirst({ where: { id: paymentId, organizationId } });
      if (!payment) throw new NotFoundException('Payment not found in this organization.');
      if (!payment.simulated) throw new ConflictException('Only sandbox payments can use simulated settlement.');
      if (payment.status !== 'APPROVED') throw new ConflictException('Payment must be approved before simulated settlement.');
      const evidence = buildSimulationSettlementEvidence(payment);
      const changed = await tx.payment.updateMany({
        where: { id: paymentId, organizationId, simulated: true, status: 'APPROVED' },
        data: { status: 'SIMULATED_SETTLED' },
      });
      if (changed.count !== 1) throw new ConflictException('Payment state changed before settlement; reload and retry.');
      const updated = await tx.payment.findFirst({ where: { id: paymentId, organizationId } });
      if (!updated) throw new NotFoundException('Payment disappeared during simulated settlement.');
      await tx.auditEvent.create({ data: {
        organizationId, actorId, action: 'PAYMENT_SIMULATED_SETTLED', resourceType: 'Payment',
        resourceId: paymentId, metadata: { evidenceVersion: evidence.payload.version, evidencePayload: evidence.payload, evidenceHash: evidence.hash },
      } });
      return { ...updated, mode: 'SIMULATED', evidence };
    });
  }

  async verifySimulation(organizationId: string, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({ where: { id: paymentId, organizationId } });
    if (!payment) throw new NotFoundException('Payment not found in this organization.');
    const event = await this.prisma.auditEvent.findFirst({
      where: { organizationId, resourceType: 'Payment', resourceId: paymentId, action: 'PAYMENT_SIMULATED_SETTLED' },
      orderBy: { createdAt: 'desc' },
    });
    const evidence = buildSimulationSettlementEvidence(payment);
    const metadata = event?.metadata as Record<string, unknown> | undefined;
    const verified = payment.simulated === true && payment.status === 'SIMULATED_SETTLED' &&
      metadata?.evidenceVersion === evidence.payload.version && metadata?.evidenceHash === evidence.hash;
    return {
      mode: 'SIMULATED',
      verified,
      status: verified ? 'VERIFIED' : 'UNVERIFIED',
      paymentId,
      evidenceHash: evidence.hash,
      message: verified
        ? 'Sandbox evidence matches the persisted payment fields and settlement audit record. This is not blockchain settlement proof.'
        : 'Sandbox evidence is missing or does not match. No blockchain settlement is claimed.',
    };
  }

  async create(organizationId: string, actorId: string, input: PaymentInput, idempotencyKey: string) {
    await this.prisma.idempotencyRecord.deleteMany({ where: { organizationId, key: idempotencyKey, expiresAt: { lte: new Date() } } });
    const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const existing = await this.prisma.idempotencyRecord.findUnique({ where: { organizationId_key: { organizationId, key: idempotencyKey } } });
    if (existing) {
      if (existing.requestHash !== requestHash) throw new ConflictException('Idempotency key was already used with a different request');
      return existing.response;
    }
    const reference = input.reference ?? `axis_${randomUUID()}`;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const payment = await tx.payment.create({ data: {
          organizationId, reference, counterparty: input.counterparty, amount: input.amount.toFixed(4),
          currency: input.currency, status: 'PENDING', simulated: true, riskLevel: 'LOW',
        } });
        await tx.auditEvent.create({ data: {
          organizationId, actorId, action: 'PAYMENT_SIMULATED_CREATED', resourceType: 'Payment',
          resourceId: payment.id, metadata: { reference, currency: input.currency, amount: input.amount },
        } });
        const response = { ...payment, mode: 'SIMULATED' as const };
        await tx.idempotencyRecord.create({ data: {
          organizationId, key: idempotencyKey, requestHash, response: response as never,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        } });
        return response;
      });
    } catch (error) {
      const replay = await this.prisma.idempotencyRecord.findUnique({ where: { organizationId_key: { organizationId, key: idempotencyKey } } });
      if (replay) {
        if (replay.requestHash !== requestHash) throw new ConflictException('Idempotency key was already used with a different request');
        return replay.response;
      }
      throw error;
    }
  }
}

type SimulationEvidencePayment = {
  id: string;
  organizationId: string;
  reference: string;
  counterparty: string;
  amount: { toString(): string } | string | number;
  currency: string;
  createdAt: Date;
  simulated: boolean;
};

export function buildSimulationSettlementEvidence(payment: SimulationEvidencePayment) {
  const payload = {
    version: 'axis-sandbox-settlement-v1',
    paymentId: payment.id,
    organizationId: payment.organizationId,
    reference: payment.reference,
    counterparty: payment.counterparty,
    amount: String(payment.amount),
    currency: payment.currency,
    createdAt: payment.createdAt.toISOString(),
    simulated: payment.simulated,
  };
  return { payload, hash: createHash('sha256').update(JSON.stringify(payload)).digest('hex') };
}
