import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { NearOwnerIntentsService } from './near-owner-intents.service';

describe('NearOwnerIntentsService', () => {
  const prisma = {
    idempotencyRecord: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => callback({ idempotencyRecord: { create: jest.fn().mockResolvedValue({ id: 'record' }) } })),
    _unused: { update: jest.fn(),
    },
  } as never;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NEAR_INTENTS_OPERATOR_JURISDICTION = 'GB';
    process.env.NEAR_INTENTS_PROVIDER_ENABLED = 'false';
    process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED = 'false';
    delete process.env.NEAR_INTENTS_AGENT_API_KEY;
  });

  afterEach(() => jest.restoreAllMocks());

  it('fails closed before any provider or database access while provider access is disabled', async () => {
    const service = new NearOwnerIntentsService(prisma);
    await expect(service.generateAgentCreate(
      { organizationId: 'org_1', actorId: 'user_1' },
      { name: 'AXIS test', owner: { type: 'near', account_id: 'alice.near', public_key: 'ed25519:12345678901234567890123456789012' }, policy: {} },
      'axis-test-key-0001',
    )).rejects.toBeInstanceOf(ForbiddenException);
    expect((prisma as any).idempotencyRecord.findUnique).not.toHaveBeenCalled();
  });

  it('generates an owner intent and persists actor-scoped correlation metadata', async () => {
    process.env.NEAR_INTENTS_PROVIDER_ENABLED = 'true';
    process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED = 'true';
    process.env.NEAR_INTENTS_AGENT_API_KEY = 'test-server-key';
    (prisma as any).idempotencyRecord.findUnique.mockResolvedValue(null);
    (prisma as any).idempotencyRecord.create.mockResolvedValue({ id: 'record_1' });
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ correlation_id: 'intent_12345678', status: 'PENDING_SIGNATURE', intent: { standard: 'nep366', payload: 'opaque' }, preview: { summary: 'Create agent' } }),
    } as Response);

    const service = new NearOwnerIntentsService(prisma);
    const result = await service.generateAgentCreate(
      { organizationId: 'org_1', actorId: 'user_1' },
      { name: 'AXIS test', owner: { type: 'near', account_id: 'alice.near', public_key: 'ed25519:12345678901234567890123456789012' }, policy: { limits: {} } },
      'axis-test-key-0001',
    );

    expect(result.correlation_id).toBe('intent_12345678');
    expect((prisma as any).$transaction).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.agentsonintents.com/v1/generate-intent',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('does not allow another user in the same organization to submit an owner intent', async () => {
    process.env.NEAR_INTENTS_PROVIDER_ENABLED = 'true';
    process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED = 'true';
    process.env.NEAR_INTENTS_AGENT_API_KEY = 'test-server-key';
    (prisma as any).idempotencyRecord.findUnique.mockResolvedValue({
      id: 'record_1',
      response: { actorId: 'owner_1', type: 'agent_create', generated: { correlation_id: 'intent_12345678' } },
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    const service = new NearOwnerIntentsService(prisma);

    await expect(service.submitAgentCreate(
      { organizationId: 'org_1', actorId: 'different_user' },
      'intent_12345678',
      { signature: 'not-a-real-signature' },
    )).rejects.toBeInstanceOf(NotFoundException);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
