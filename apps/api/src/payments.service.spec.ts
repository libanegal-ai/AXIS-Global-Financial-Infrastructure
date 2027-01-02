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

describe('sandbox payment lifecycle and evidence', () => {
  const payment = {
    id: 'payment-verified', organizationId: 'org-a', reference: 'DEMO-VERIFY',
    counterparty: 'Example Ltd', amount: { toString: () => '12.0000' },
    currency: 'USD', createdAt: new Date('2027-01-02T12:00:00.000Z'), simulated: true,
    status: 'APPROVED',
  };

  it('approves only sandbox payments using an atomic state transition', async () => {
    const tx = {
      payment: {
        findFirst: jest.fn().mockResolvedValueOnce(payment).mockResolvedValueOnce({ ...payment, status: 'APPROVED' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditEvent: { create: jest.fn().mockResolvedValue({ id: 'audit-approve' }) },
    };
    const prisma = { $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)) };
    const service = new PaymentsService(prisma as never);
    await expect(service.approveSimulation('org-a', 'owner-a', payment.id)).resolves.toMatchObject({ status: 'APPROVED', mode: 'SIMULATED' });
    expect(tx.payment.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ status: { in: ['PENDING', 'UNDER_REVIEW'] }, simulated: true }) }));
    expect(tx.auditEvent.create).toHaveBeenCalled();
  });

  it('creates a reproducible sandbox evidence hash after approval', async () => {
    const tx = {
      payment: {
        findFirst: jest.fn().mockResolvedValueOnce(payment).mockResolvedValueOnce({ ...payment, status: 'SIMULATED_SETTLED' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      auditEvent: { create: jest.fn().mockResolvedValue({ id: 'audit-settle' }) },
    };
    const prisma = { $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)) };
    const service = new PaymentsService(prisma as never);
    const result = await service.settleSimulation('org-a', 'owner-a', payment.id);
    expect(result.evidence.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(tx.auditEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ action: 'PAYMENT_SIMULATED_SETTLED' }) }));
  });

  it('verifies evidence only when the persisted record and audit hash match', async () => {
    const { buildSimulationSettlementEvidence } = await import('./payments.service');
    const evidence = buildSimulationSettlementEvidence(payment);
    const prisma = {
      payment: { findFirst: jest.fn().mockResolvedValue({ ...payment, status: 'SIMULATED_SETTLED' }) },
      auditEvent: { findFirst: jest.fn().mockResolvedValue({ metadata: { evidenceVersion: evidence.payload.version, evidenceHash: evidence.hash } }) },
    };
    const service = new PaymentsService(prisma as never);
    await expect(service.verifySimulation('org-a', payment.id)).resolves.toMatchObject({ verified: true, status: 'VERIFIED', mode: 'SIMULATED' });
  });
});
