import { ForbiddenException } from '@nestjs/common';
import { NearOwnerIntentsService } from './near-owner-intents.service';
describe('NearOwnerIntentsService', () => {
  const prisma = { idempotencyRecord: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() } } as never;
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NEAR_INTENTS_PROVIDER_ENABLED = 'false';
    process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED = 'false';
    process.env.NEAR_INTENTS_OPERATOR_JURISDICTION = 'GB';
    delete process.env.NEAR_INTENTS_AGENT_API_KEY;
  });
  it('fails closed before any provider or database access while provider access is disabled', async () => {
    const service = new NearOwnerIntentsService(prisma);
    await expect(service.generateAgentCreate({ organizationId: 'org_1', actorId: 'user_1' }, { name: 'AXIS test', owner: { type: 'near', account_id: 'alice.near', public_key: 'ed25519:12345678901234567890123456789012' }, policy: {} }, 'axis-test-key-0001')).rejects.toBeInstanceOf(ForbiddenException);
    expect((prisma as any).idempotencyRecord.findUnique).not.toHaveBeenCalled();
  });
});