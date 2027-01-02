import {
  BadRequestException, ConflictException, ForbiddenException, Injectable,
  NotFoundException, ServiceUnavailableException, OnModuleDestroy, OnModuleInit,
} from '@nestjs/common';
import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { PrismaService } from './prisma.service';
import { assertNearProviderEligibility } from './near-intents.service';

const AGENT_API_BASE = 'https://api.agentsonintents.com';
type Actor = { organizationId: string; actorId: string };
type IntentType = 'agent_create' | 'grant_issue' | 'grant_revoke';
type StoredIntent = {
  actorId: string;
  type: IntentType;
  agentId?: string;
  grantId?: string;
  generated: Record<string, any>;
  submitted?: Record<string, unknown>;
  status?: Record<string, any>;
  encryptedGrantToken?: string;
};
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return '{' + Object.keys(object).sort().map((key) => JSON.stringify(key) + ':' + stableJson(object[key])).join(',') + '}';
  }
  return JSON.stringify(value) ?? 'undefined';
}

type AgentCreateInput = {
  name: string;
  owner: { type: 'near'; account_id: string; public_key?: string };
  policy: Record<string, unknown>;
  external_user_id?: string;
};

export function encryptNearGrantToken(token: string, encodedKey = process.env.NEAR_INTENTS_GRANT_ENCRYPTION_KEY): string {
  if (!encodedKey) throw new ServiceUnavailableException('NEAR_INTENTS_GRANT_ENCRYPTION_KEY is not configured.');
  const key = Buffer.from(encodedKey, 'base64');
  if (key.length !== 32 || key.toString('base64').replace(/=+$/, '') !== encodedKey.replace(/=+$/, '')) {
    throw new ServiceUnavailableException('NEAR_INTENTS_GRANT_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), ciphertext.toString('base64url')].join('.');
}

export function decryptNearGrantToken(envelope: string, encodedKey = process.env.NEAR_INTENTS_GRANT_ENCRYPTION_KEY): string {
  if (!encodedKey) throw new ServiceUnavailableException('NEAR_INTENTS_GRANT_ENCRYPTION_KEY is not configured.');
  const key = Buffer.from(encodedKey, 'base64');
  if (key.length !== 32) throw new ServiceUnavailableException('Invalid NEAR grant encryption key.');
  const [version, iv, tag, ciphertext] = envelope.split('.');
  if (version !== 'v1' || !iv || !tag || !ciphertext) throw new ServiceUnavailableException('Invalid encrypted NEAR grant token envelope.');
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    throw new ServiceUnavailableException('NEAR grant token could not be decrypted; verify the configured encryption key.');
  }
}

@Injectable()
export class NearOwnerIntentsService implements OnModuleInit, OnModuleDestroy {
  private cleanupTimer?: NodeJS.Timeout;
  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    this.cleanupTimer = setInterval(() => { void this.cleanupExpiredGrantIntents(); }, 60 * 60 * 1000);
    this.cleanupTimer.unref();
    void this.cleanupExpiredGrantIntents();
  }

  onModuleDestroy() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  private async cleanupExpiredGrantIntents() {
    try {
      const expired = await this.prisma.idempotencyRecord.findMany({
        where: { key: { startsWith: 'near-owner-correlation:' }, expiresAt: { lt: new Date() } },
        take: 250,
      });
      for (const record of expired) {
        const stored = record.response as unknown as StoredIntent;
        if (stored.type === 'grant_issue' && stored.encryptedGrantToken) {
          const scrubbed = { ...stored };
          delete scrubbed.encryptedGrantToken;
          await this.prisma.idempotencyRecord.update({
            where: { id: record.id },
            data: { response: scrubbed as never },
          });
        }
      }
    } catch {
      // Cleanup is best-effort; provider access remains gated independently.
    }
  }

  private apiKey(): string {
    assertNearProviderEligibility({
      enabled: process.env.NEAR_INTENTS_PROVIDER_ENABLED,
      userEligibilityVerified: process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED,
      operatorJurisdiction: process.env.NEAR_INTENTS_OPERATOR_JURISDICTION,
    });
    const key = process.env.NEAR_INTENTS_AGENT_API_KEY;
    if (!key) throw new ServiceUnavailableException('NEAR_INTENTS_AGENT_API_KEY is not configured on the server.');
    return key;
  }

  private async request(path: string, key: string, init: RequestInit): Promise<Record<string, any>> {
    let response: Response;
    try {
      response = await fetch(AGENT_API_BASE + path, {
        ...init,
        headers: { 'content-type': 'application/json', 'X-API-Key': key, ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      throw new ServiceUnavailableException('NEAR Agent API could not be reached.');
    }
    const raw = await response.text();
    let body: unknown;
    try { body = raw ? JSON.parse(raw) : {}; }
    catch { throw new ServiceUnavailableException('NEAR Agent API returned invalid JSON.'); }
    if (!response.ok) throw new ServiceUnavailableException({
      message: 'NEAR Agent API request failed.',
      providerStatus: response.status,
      providerResponse: body,
    });
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new ServiceUnavailableException('NEAR Agent API returned an unexpected response.');
    }
    return body as Record<string, any>;
  }

  private async ownedAgent(actor: Actor, agentId: string) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(agentId)) throw new NotFoundException('Agent not found.');
    const record = await this.prisma.idempotencyRecord.findUnique({
      where: { organizationId_key: { organizationId: actor.organizationId, key: 'near-owner-agent:' + agentId } },
    });
    if (!record) throw new NotFoundException('Agent not found.');
    const value = record.response as unknown as { actorId?: string; agentId?: string };
    if (value.actorId !== actor.actorId || value.agentId !== agentId) throw new NotFoundException('Agent not found.');
    return record;
  }

  private async persistIntent(actor: Actor, idempotencyKey: string, requestHash: string, stored: StoredIntent) {
    const correlationId = stored.generated.correlation_id;
    if (typeof correlationId !== 'string' || !/^intent_[A-Za-z0-9_-]{8,128}$/.test(correlationId)) {
      throw new ServiceUnavailableException('NEAR Agent API did not return a valid correlation_id.');
    }
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const idempotencyStored: StoredIntent = { ...stored };
    delete idempotencyStored.encryptedGrantToken;
    await this.prisma.$transaction(async (tx) => {
      await tx.idempotencyRecord.create({
        data: { organizationId: actor.organizationId, key: idempotencyKey, requestHash, response: idempotencyStored as never, expiresAt },
      });
      await tx.idempotencyRecord.create({
        data: {
          organizationId: actor.organizationId,
          key: 'near-owner-correlation:' + correlationId,
          requestHash,
          response: stored as never,
          expiresAt,
        },
      });
    });
    return stored.generated;
  }

  async generateAgentCreate(actor: Actor, input: AgentCreateInput, idempotencyKey: string) {
    const key = this.apiKey();
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey ?? '')) {
      throw new BadRequestException('A valid Idempotency-Key header (8–128 safe characters) is required.');
    }
    if (!input.name?.trim() || input.name.length > 80 || input.owner?.type !== 'near' ||
      !/^[a-z0-9._-]{2,64}$/.test(input.owner.account_id) ||
      (input.owner.public_key && !/^ed25519:[1-9A-HJ-NP-Za-km-z]{32,64}$/.test(input.owner.public_key))) {
      throw new BadRequestException('A valid name and NEAR owner account are required.');
    }
    const requestKey = 'near-owner-key:' + idempotencyKey;
    const requestHash = createHash('sha256').update(JSON.stringify({ input, actorId: actor.actorId })).digest('hex');
    const existing = await this.prisma.idempotencyRecord.findUnique({
      where: { organizationId_key: { organizationId: actor.organizationId, key: requestKey } },
    });
    if (existing) {
      if (existing.requestHash !== requestHash) throw new ConflictException('Idempotency key was already used with a different request.');
      const stored = existing.response as unknown as StoredIntent;
      if (stored.actorId !== actor.actorId) throw new ForbiddenException('This idempotency key belongs to another user.');
      return stored.generated;
    }
    const generated = await this.request('/v1/generate-intent', key, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ type: 'agent_create', ...input, external_user_id: actor.actorId }),
    });
    return this.persistIntent(actor, requestKey, requestHash, { actorId: actor.actorId, type: 'agent_create', generated });
  }

  async generateGrantIssue(actor: Actor, agentId: string, label: string, expiresAt: string, idempotencyKey: string) {
    const key = this.apiKey();
    await this.ownedAgent(actor, agentId);
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey ?? '')) throw new BadRequestException('A valid Idempotency-Key header is required.');
    if (typeof label !== 'string' || label.trim().length < 1 || label.trim().length > 64) throw new BadRequestException('Grant label must be 1–64 characters.');
    const expiry = Date.parse(expiresAt);
    if (!Number.isFinite(expiry) || expiry <= Date.now() || expiry > Date.now() + 365 * 24 * 60 * 60 * 1000) {
      throw new BadRequestException('Grant expiry must be in the future and no more than 365 days away.');
    }
    const requestKey = 'near-grant-issue-key:' + idempotencyKey;
    const requestHash = createHash('sha256').update(JSON.stringify({ actorId: actor.actorId, agentId, label: label.trim(), expiresAt })).digest('hex');
    const existing = await this.prisma.idempotencyRecord.findUnique({
      where: { organizationId_key: { organizationId: actor.organizationId, key: requestKey } },
    });
    if (existing) {
      if (existing.requestHash !== requestHash) throw new ConflictException('Idempotency key was already used with different grant details.');
      const stored = existing.response as unknown as StoredIntent;
      if (stored.actorId !== actor.actorId) throw new NotFoundException('Grant intent not found.');
      return stored.generated;
    }
    const token = 'ngt_' + randomBytes(32).toString('base64url');
    const commitment = createHash('sha256').update(token, 'utf8').digest('hex');
    const encryptedGrantToken = encryptNearGrantToken(token);
    const generated = await this.request('/v1/generate-intent', key, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ type: 'grant_issue', agent_id: agentId, label: label.trim(), credential: commitment, expires_at: new Date(expiry).toISOString() }),
    });
    return this.persistIntent(actor, requestKey, requestHash, {
      actorId: actor.actorId, type: 'grant_issue', agentId, generated, encryptedGrantToken,
    });
  }

  async generateGrantRevoke(actor: Actor, agentId: string, grantId: string, idempotencyKey: string) {
    const key = this.apiKey();
    await this.ownedAgent(actor, agentId);
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey ?? '')) throw new BadRequestException('A valid Idempotency-Key header is required.');
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(grantId)) throw new BadRequestException('Invalid grant ID.');
    const grantKey = 'near-owner-grant:' + agentId + ':' + grantId;
    const grantRecord = await this.prisma.idempotencyRecord.findUnique({
      where: { organizationId_key: { organizationId: actor.organizationId, key: grantKey } },
    });
    if (!grantRecord) throw new NotFoundException('Grant not found.');
    const grant = grantRecord.response as unknown as { actorId?: string; revokedAt?: string | null };
    if (grant.actorId !== actor.actorId || grant.revokedAt) throw new NotFoundException('Grant not found.');
    const requestKey = 'near-grant-revoke-key:' + idempotencyKey;
    const requestHash = createHash('sha256').update(JSON.stringify({ actorId: actor.actorId, agentId, grantId })).digest('hex');
    const existing = await this.prisma.idempotencyRecord.findUnique({
      where: { organizationId_key: { organizationId: actor.organizationId, key: requestKey } },
    });
    if (existing) {
      if (existing.requestHash !== requestHash) throw new ConflictException('Idempotency key was already used with different revoke details.');
      const stored = existing.response as unknown as StoredIntent;
      if (stored.actorId !== actor.actorId) throw new NotFoundException('Grant revoke intent not found.');
      return stored.generated;
    }
    const generated = await this.request('/v1/generate-intent', key, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ type: 'grant_revoke', agent_id: agentId, grant_id: grantId }),
    });
    return this.persistIntent(actor, requestKey, requestHash, {
      actorId: actor.actorId, type: 'grant_revoke', agentId, grantId, generated,
    });
  }

  async listGrants(actor: Actor, agentId: string) {
    const key = this.apiKey();
    await this.ownedAgent(actor, agentId);
    return this.request('/v1/agents/' + encodeURIComponent(agentId) + '/grants', key, { method: 'GET' });
  }

  private async ownedIntent(actor: Actor, correlationId: string) {
    if (!/^intent_[A-Za-z0-9_-]{8,128}$/.test(correlationId)) throw new NotFoundException('Owner intent not found.');
    const record = await this.prisma.idempotencyRecord.findUnique({
      where: { organizationId_key: { organizationId: actor.organizationId, key: 'near-owner-correlation:' + correlationId } },
    });
    if (!record) throw new NotFoundException('Owner intent not found.');
    const stored = record.response as unknown as StoredIntent;
    if (stored.actorId !== actor.actorId || stored.generated.correlation_id !== correlationId) throw new NotFoundException('Owner intent not found.');
    return { record, stored };
  }

  async submitOwnerIntent(actor: Actor, correlationId: string, signedData: Record<string, unknown>) {
    const key = this.apiKey();
    const { record, stored } = await this.ownedIntent(actor, correlationId);
    if (stored.submitted) return stored.submitted;
    const expectedIntent = stored.generated.intent;
    if (!expectedIntent || signedData.standard !== expectedIntent.standard || stableJson(signedData.payload) !== stableJson(expectedIntent.payload)) {
      throw new BadRequestException('Signed data must contain the exact intent standard and payload generated by AXIS.');
    }
    if (expectedIntent.standard === 'nep413' && (typeof signedData.public_key !== 'string' || typeof signedData.signature !== 'string')) {
      throw new BadRequestException('NEP-413 signed data must include the wallet public_key and signature.');
    }
    if (expectedIntent.standard === 'nep366' && (!signedData.signed_delegate || typeof signedData.signed_delegate !== 'object')) {
      throw new BadRequestException('NEP-366 signed data must include the wallet signed_delegate.');
    }
    if (expectedIntent.standard !== 'nep413' && expectedIntent.standard !== 'nep366') {
      throw new BadRequestException('This AXIS owner-signing route supports NEP-413 and NEP-366 only.');
    }
    const submitted = await this.request('/v1/submit-intent', key, {
      method: 'POST',
      body: JSON.stringify({ type: stored.type, correlation_id: correlationId, signed_data: signedData }),
    });
    await this.prisma.idempotencyRecord.update({
      where: { id: record.id },
      data: { response: { ...stored, submitted } as never },
    });
    return submitted;
  }

  async ownerIntentStatus(actor: Actor, correlationId: string, waitMs = 0) {
    const key = this.apiKey();
    const { record, stored } = await this.ownedIntent(actor, correlationId);
    const boundedWait = Math.max(0, Math.min(30000, Math.trunc(waitMs)));
    const query = new URLSearchParams({ correlation_id: correlationId, wait_ms: String(boundedWait) });
    const status = await this.request('/v1/status?' + query.toString(), key, { method: 'GET' });
    const successful = status.status === 'SUCCESS';
    let grantTokenPersisted = false;
    if (successful && stored.type === 'agent_create' && stored.status?.status !== 'SUCCESS') {
      const agentId = status.agent_id ?? status.details?.agent_id;
      if (typeof agentId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(agentId)) {
        const agentKey = 'near-owner-agent:' + agentId;
        const existingAgent = await this.prisma.idempotencyRecord.findUnique({
          where: { organizationId_key: { organizationId: actor.organizationId, key: agentKey } },
        });
        if (existingAgent) {
          const existingOwner = existingAgent.response as unknown as { actorId?: string };
          if (existingOwner.actorId !== actor.actorId) throw new ConflictException('NEAR agent is already linked to another AXIS owner.');
        } else {
          await this.prisma.idempotencyRecord.create({
            data: {
              organizationId: actor.organizationId, key: agentKey,
              requestHash: createHash('sha256').update(actor.actorId + ':' + agentId).digest('hex'),
              response: { actorId: actor.actorId, agentId } as never,
              expiresAt: new Date('9999-12-31T23:59:59.999Z'),
            },
          });
        }
        await this.prisma.auditEvent.create({ data: {
          organizationId: actor.organizationId, actorId: actor.actorId,
          action: 'NEAR_AGENT_OWNER_CREATED', resourceType: 'NearAgent', resourceId: agentId,
          metadata: { correlationId, providerStatus: 'SUCCESS' },
        } });
      }
    }
    if (successful && stored.type === 'grant_issue' && stored.status?.status !== 'SUCCESS') {
      const grantId = status.details?.grant?.grant_id ?? status.grant?.grant_id;
      if (typeof grantId === 'string' && stored.agentId && stored.encryptedGrantToken) {
        const grantKey = 'near-owner-grant:' + stored.agentId + ':' + grantId;
        await this.prisma.idempotencyRecord.upsert({
          where: { organizationId_key: { organizationId: actor.organizationId, key: grantKey } },
          create: {
            organizationId: actor.organizationId, key: grantKey,
            requestHash: createHash('sha256').update(actor.actorId + ':' + stored.agentId + ':' + grantId).digest('hex'),
            response: {
              actorId: actor.actorId, agentId: stored.agentId, grantId, sourceCorrelationId: correlationId,
              label: status.details?.grant?.label ?? stored.generated.preview?.summary ?? 'NEAR grant',
              expiresAt: status.details?.grant?.expires_at ?? null,
              encryptedGrantToken: stored.encryptedGrantToken,
              revokedAt: null,
            } as never,
            expiresAt: new Date('9999-12-31T23:59:59.999Z'),
          },
          update: {},
        });
        grantTokenPersisted = true;
        await this.prisma.auditEvent.create({ data: {
          organizationId: actor.organizationId, actorId: actor.actorId,
          action: 'NEAR_GRANT_ISSUED', resourceType: 'NearGrant', resourceId: grantId,
          metadata: { agentId: stored.agentId, correlationId, label: status.details?.grant?.label ?? null },
        } });
      }
    }
    if (successful && stored.type === 'grant_revoke' && stored.status?.status !== 'SUCCESS' && stored.agentId && stored.grantId) {
      const grantKey = 'near-owner-grant:' + stored.agentId + ':' + stored.grantId;
      const grantRecord = await this.prisma.idempotencyRecord.findUnique({
        where: { organizationId_key: { organizationId: actor.organizationId, key: grantKey } },
      });
      if (grantRecord) {
        const grant = grantRecord.response as unknown as Record<string, unknown>;
        await this.prisma.idempotencyRecord.update({
          where: { id: grantRecord.id },
          data: { response: { ...grant, revokedAt: new Date().toISOString(), encryptedGrantToken: null } as never },
        });
        await this.prisma.auditEvent.create({ data: {
          organizationId: actor.organizationId, actorId: actor.actorId,
          action: 'NEAR_GRANT_REVOKED', resourceType: 'NearGrant', resourceId: stored.grantId,
          metadata: { agentId: stored.agentId, correlationId, providerStatus: 'SUCCESS' },
        } });
      }
    }
    const updatedIntent: StoredIntent = { ...stored, status };
    if (stored.type === 'grant_issue' && (status.status === 'FAILED' || grantTokenPersisted)) {
      delete updatedIntent.encryptedGrantToken;
    }
    await this.prisma.idempotencyRecord.update({
      where: { id: record.id },
      data: { response: updatedIntent as never },
    });
    return status;
  }

  async generateAgentCreateIntent(actor: Actor, input: AgentCreateInput, idempotencyKey: string) {
    return this.generateAgentCreate(actor, input, idempotencyKey);
  }
}
