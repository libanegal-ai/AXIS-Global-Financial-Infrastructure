import { PaymentsService } from './payments.service';
describe('PaymentsService', () => {
  const organizationId = 'org-a';
  const actorId = 'user-a';
  const input = { counterparty: 'Example Ltd', amount: 12, currency: 'USD', reference: 'DEMO-2' };
  it('lists only the requested organization records', async () => {
    const rows = [{ id: 'payment-1', reference: 'DEMO-1' }];
    const prisma = { payment: { findMany: jest.fn().mockResolvedValue(rows) } };
    const service = new PaymentsService(prisma as never);
    await expect(service.list(organizationId)).resolves.toEqual({ mode: 'SIMULATED', data: rows });
    expect(prisma.payment.findMany).toHaveBeenCalledWith({ where: { organizationId }, orderBy: { createdAt: 'desc' }, take: 100 });
  });
  it('persists payment, audit and idempotency in one transaction', async () => {
    const payment = { id: 'payment-2', reference: 'DEMO-2', simulated: true };
    const tx = {
      payment: { create: jest.fn().mockResolvedValue(payment) },
      auditEvent: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
      idempotencyRecord: { create: jest.fn().mockResolvedValue({ id: 'idem-1' }) },
    };
    const prisma = {
      idempotencyRecord: { deleteMany: jest.fn(), findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
    };
    const service = new PaymentsService(prisma as never);
    await expect(service.create(organizationId, actorId, input, 'idem-key-0001')).resolves.toMatchObject({ id: 'payment-2', mode: 'SIMULATED' });
    expect(tx.payment.create).toHaveBeenCalled();
    expect(tx.auditEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'PAYMENT_SIMULATED_CREATED', resourceId: 'payment-2' }) }));
    expect(tx.idempotencyRecord.create).toHaveBeenCalled();
  });
});