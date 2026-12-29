import { ConflictException, Injectable } from '@nestjs/common';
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