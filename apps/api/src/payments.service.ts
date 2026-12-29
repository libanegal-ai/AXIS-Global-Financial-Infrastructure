import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from './prisma.service';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const data = await this.prisma.payment.findMany({
      where: { organizationId: 'axis-demo-org' },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { mode: 'SIMULATED', data };
  }

  async create(input: { counterparty: string; amount: number; currency: string; reference?: string }) {
    const reference = input.reference ?? `axis_${randomUUID()}`;
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          organizationId: 'axis-demo-org',
          reference,
          counterparty: input.counterparty,
          amount: input.amount.toFixed(4),
          currency: input.currency,
          status: 'PENDING',
          simulated: true,
          riskLevel: 'LOW',
        },
      });
      await tx.auditEvent.create({
        data: {
          organizationId: 'axis-demo-org',
          actorId: 'demo-api',
          action: 'PAYMENT_SIMULATED_CREATED',
          resourceType: 'Payment',
          resourceId: payment.id,
          metadata: { reference, currency: input.currency, amount: input.amount },
        },
      });
      return { ...payment, mode: 'SIMULATED' as const };
    });
  }
}
