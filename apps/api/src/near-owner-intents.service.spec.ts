import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { decryptNearGrantToken, encryptNearGrantToken, NearOwnerIntentsService } from './near-owner-intents.service';

const prisma: any = {
  idempotencyRecord: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    findMany: jest.fn().mockResolvedValue([]),
    upsert: jest.fn(),
  },
  auditEvent: { create: jest.fn() },
  $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => callback({ idempotencyRecord: { create: jest.fn().mockResolvedValue({ id: 'record' }) } })),
};

describe('NearOwnerIntentsService', () => {

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NEAR_INTENTS_OPERATOR_JURISDICTION = 'GB';
    process.env.NEAR_INTENTS_PROVIDER_ENABLED = 'false';
    process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED = 'false';
    delete process.env.NEAR_INTENTS_AGENT_API_KEY;
    delete process.env.NEAR_INTENTS_GRANT_ENCRYPTION_KEY;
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
      response: { actorId: 'owner_1', type: 'agent_create', generated: { correlation_id: 'intent_12345678', intent: { standard: 'nep366', payload: { receiver_id: 'agent.near', actions: [] } } } },
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    const service = new NearOwnerIntentsService(prisma);

    await expect(service.submitOwnerIntent(
      { organizationId: 'org_1', actorId: 'different_user' },
      'intent_12345678',
      { standard: 'nep366', payload: { receiver_id: 'agent.near', actions: [] }, signed_delegate: { signature: 'not-a-real-signature' } },
    )).rejects.toBeInstanceOf(NotFoundException);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});


describe('NEAR grant token encryption', () => {
  const key = Buffer.alloc(32, 7).toString('base64');

  it('encrypts grant tokens with authenticated encryption and decrypts them only with the same key', () => {
    const token = 'ngt_test_secret_token';
    const envelope = encryptNearGrantToken(token, key);
    expect(envelope).not.toContain(token);
    expect(envelope.split('.')).toHaveLength(4);
    expect(decryptNearGrantToken(envelope, key)).toBe(token);
    expect(() => decryptNearGrantToken(envelope, Buffer.alloc(32, 8).toString('base64'))).toThrow();
  });

  it('rejects missing or incorrectly sized encryption keys', () => {
    expect(() => encryptNearGrantToken('ngt_test', undefined)).toThrow();
    expect(() => encryptNearGrantToken('ngt_test', Buffer.alloc(16, 1).toString('base64'))).toThrow();
  });
});


describe('NEAR grant issue lifecycle', () => {
  it('sends only a token commitment to NEAR and persists the token encrypted', async () => {
    const key = Buffer.alloc(32, 9).toString('base64');
    process.env.NEAR_INTENTS_PROVIDER_ENABLED = 'true';
    process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED = 'true';
    process.env.NEAR_INTENTS_AGENT_API_KEY = 'test-server-key';
    process.env.NEAR_INTENTS_GRANT_ENCRYPTION_KEY = key;
    (prisma as any).idempotencyRecord.findUnique
      .mockResolvedValueOnce({ response: { actorId: 'owner_1', agentId: 'agent_1' } })
      .mockResolvedValueOnce(null);
    const txCreate = jest.fn().mockResolvedValue({ id: 'created' });
    (prisma as any).$transaction.mockImplementationOnce(async (callback: (tx: any) => Promise<unknown>) =>
      callback({ idempotencyRecord: { create: txCreate } }));
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({
        correlation_id: 'intent_grant_12345678', type: 'grant_issue',
        intent: { standard: 'nep413', payload: { message: 'grant terms', recipient: 'api.agentsonintents.com', nonce: 'AA==' } },
        preview: { summary: 'Issue AXIS assistant grant' },
      }),
    } as Response);

    const service = new NearOwnerIntentsService(prisma);
    const generated = await service.generateGrantIssue(
      { organizationId: 'org_1', actorId: 'owner_1' },
      'agent_1', 'AXIS assistant', new Date(Date.now() + 7 * 86400000).toISOString(), 'grant-issue-test-01',
    );

    const requestBody = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(requestBody.type).toBe('grant_issue');
    expect(requestBody.credential).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(generated)).not.toContain('ngt_');
    expect(txCreate).toHaveBeenCalledTimes(2);
    expect(txCreate.mock.calls[0][0].data.response.encryptedGrantToken).toBeUndefined();
    const stored = txCreate.mock.calls[1][0].data.response;
    expect(stored.encryptedGrantToken).toMatch(/^v1\./);
    expect(decryptNearGrantToken(stored.encryptedGrantToken, key)).toMatch(/^ngt_/);
    expect(JSON.stringify(stored)).not.toContain(decryptNearGrantToken(stored.encryptedGrantToken, key));
  });
});


describe('NEAR owner signature binding', () => {
  beforeEach(() => {
    process.env.NEAR_INTENTS_PROVIDER_ENABLED = 'true';
    process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED = 'true';
    process.env.NEAR_INTENTS_AGENT_API_KEY = 'test-server-key';
  });

  it('rejects a wallet signature whose payload differs from the stored provider intent', async () => {
    (prisma as any).idempotencyRecord.findUnique.mockResolvedValue({
      id: 'intent-record',
      response: {
        actorId: 'owner_1', type: 'agent_create',
        generated: { correlation_id: 'intent_12345678', intent: { standard: 'nep366', payload: { receiver_id: 'agent.near', actions: [] } } },
      },
    });
    const fetchSpy = jest.spyOn(global, 'fetch');
    const service = new NearOwnerIntentsService(prisma);
    await expect(service.submitOwnerIntent(
      { organizationId: 'org_1', actorId: 'owner_1' },
      'intent_12345678',
      { standard: 'nep366', payload: { receiver_id: 'attacker.near', actions: [] }, signed_delegate: {} },
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('submits only a signature bound to the exact stored intent payload', async () => {
    (prisma as any).idempotencyRecord.findUnique.mockResolvedValue({
      id: 'intent-record',
      response: {
        actorId: 'owner_1', type: 'agent_create',
        generated: { correlation_id: 'intent_12345678', intent: { standard: 'nep366', payload: { receiver_id: 'agent.near', actions: [] } } },
      },
    });
    (prisma as any).idempotencyRecord.update.mockResolvedValue({ id: 'intent-record' });
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ correlation_id: 'intent_12345678', status: 'PENDING' }),
    } as Response);
    const service = new NearOwnerIntentsService(prisma);
    await service.submitOwnerIntent(
      { organizationId: 'org_1', actorId: 'owner_1' },
      'intent_12345678',
      { standard: 'nep366', payload: { actions: [], receiver_id: 'agent.near' }, signed_delegate: { signature: 'wallet-signature' } },
    );
    const body = JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body);
    expect(body.type).toBe('agent_create');
    expect(body.correlation_id).toBe('intent_12345678');
    expect(body.signed_data.signed_delegate.signature).toBe('wallet-signature');
  });
});
