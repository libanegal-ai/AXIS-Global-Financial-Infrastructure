import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  it('lists payments for the demo organization', async () => {
    const rows = [{ id: 'payment-1', reference: 'DEMO-1' }];
    const prisma = {
      payment: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    const service = new PaymentsService(prisma as never);
    await expect(service.list()).resolves.toEqual({ mode: 'SIMULATED', data: rows });
    expect(prisma.payment.findMany).toHaveBeenCalledWith({
      where: { organizationId: 'axis-demo-org' },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  });

  it('persists payment and audit event in one transaction', async () => {
    const payment = { id: 'payment-2', reference: 'DEMO-2', simulated: true };
    const tx = {
      payment: { create: jest.fn().mockResolvedValue(payment) },
      auditEvent: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    };
    const prisma = { $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)) };
    const service = new PaymentsService(prisma as never);
    await expect(service.create({ counterparty: 'Example Ltd', amount: 12, currency: 'USD', reference: 'DEMO-2' }))
      .resolves.toMatchObject({ id: 'payment-2', mode: 'SIMULATED' });
    expect(tx.payment.create).toHaveBeenCalled();
    expect(tx.auditEvent.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'PAYMENT_SIMULATED_CREATED', resourceId: 'payment-2' }),
    }));
  });
});
