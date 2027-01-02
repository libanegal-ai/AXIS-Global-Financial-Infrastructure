import { ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from './prisma.service';
import { assertNearProviderEligibility } from './near-intents.service';

const AGENT_API_BASE = 'https://api.agentsonintents.com';
type Actor = { organizationId: string; actorId: string };
type AgentCreateInput = { name: string; owner: { type: 'near'; account_id: string; public_key: string }; policy: Record<string, unknown>; external_user_id?: string };
type StoredIntent = { actorId: string; type: 'agent_create'; generated: Record<string, unknown>; submitted?: Record<string, unknown> };

@Injectable()
export class NearOwnerIntentsService {
  constructor(private readonly prisma: PrismaService) {}
  private apiKey(): string {
    assertNearProviderEligibility({ enabled: process.env.NEAR_INTENTS_PROVIDER_ENABLED, userEligibilityVerified: process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED, operatorJurisdiction: process.env.NEAR_INTENTS_OPERATOR_JURISDICTION });
    const key = process.env.NEAR_INTENTS_AGENT_API_KEY;
    if (!key) throw new ServiceUnavailableException('NEAR_INTENTS_AGENT_API_KEY is not configured on the server.');
    return key;
  }
  private async request(path: string, key: string, init: RequestInit): Promise<Record<string, unknown>> {
    let response: Response;
    try { response = await fetch(AGENT_API_BASE + path, { ...init, headers: { 'content-type': 'application/json', 'X-API-Key': key, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(12000) }); }
    catch { throw new ServiceUnavailableException('NEAR Agent API could not be reached.'); }
    const raw = await response.text();
    let body: unknown;
    try { body = raw ? JSON.parse(raw) : {}; } catch { throw new ServiceUnavailableException('NEAR Agent API returned invalid JSON.'); }
    if (!response.ok) throw new ServiceUnavailableException({ message: 'NEAR Agent API request failed.', providerStatus: response.status, providerResponse: body });
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ServiceUnavailableException('NEAR Agent API returned an unexpected response.');
    return body as Record<string, unknown>;
  }
  async generateAgentCreate(actor: Actor, input: AgentCreateInput, idempotencyKey: string) {
    const key = this.apiKey();
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey ?? '')) throw new ConflictException('A valid Idempotency-Key header (8–128 safe characters) is required.');
    const requestKey = 'near-owner-key:' + idempotencyKey;
    const requestHash = createHash('sha256').update(JSON.stringify({ input, actorId: actor.actorId })).digest('hex');
    const existing = await this.prisma.idempotencyRecord.findUnique({ where: { organizationId_key: { organizationId: actor.organizationId, key: requestKey } } });
    if (existing) {
      if (existing.requestHash !== requestHash) throw new ConflictException('Idempotency key was already used with a different request.');
      const stored = existing.response as unknown as StoredIntent;
      if (stored.actorId !== actor.actorId) throw new ForbiddenException('This idempotency key belongs to another user.');
      return stored.generated;
    }
    const generated = await this.request('/v1/generate-intent', key, { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey }, body: JSON.stringify({ type: 'agent_create', ...input, external_user_id: actor.actorId }) });
    const correlationId = generated.correlation_id;
    if (typeof correlationId !== 'string' || !/^intent_[A-Za-z0-9_-]{8,128}$/.test(correlationId)) throw new ServiceUnavailableException('NEAR Agent API did not return a valid correlation_id.');
    const stored: StoredIntent = { actorId: actor.actorId, type: 'agent_create', generated };
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.prisma.$transaction(async (tx) => {
      await tx.idempotencyRecord.create({ data: { organizationId: actor.organizationId, key: requestKey, requestHash, response: stored as never, expiresAt } });
      await tx.idempotencyRecord.create({ data: { organizationId: actor.organizationId, key: 'near-owner-correlation:' + correlationId, requestHash, response: stored as never, expiresAt } });
    });
    return generated;
  }
  private async ownedIntent(actor: Actor, correlationId: string) {
    if (!/^intent_[A-Za-z0-9_-]{8,128}$/.test(correlationId)) throw new NotFoundException('Owner intent not found.');
    const record = await this.prisma.idempotencyRecord.findUnique({ where: { organizationId_key: { organizationId: actor.organizationId, key: 'near-owner-correlation:' + correlationId } } });
    if (!record) throw new NotFoundException('Owner intent not found.');
    const stored = record.response as unknown as StoredIntent;
    if (stored.actorId !== actor.actorId || stored.generated.correlation_id !== correlationId) throw new NotFoundException('Owner intent not found.');
    return { record, stored };
  }
  async submitAgentCreate(actor: Actor, correlationId: string, signedData: Record<string, unknown>) {
    const key = this.apiKey();
    const { record, stored } = await this.ownedIntent(actor, correlationId);
    if (stored.submitted) return stored.submitted;
    const submitted = await this.request('/v1/submit-intent', key, { method: 'POST', body: JSON.stringify({ type: 'agent_create', correlation_id: correlationId, signed_data: signedData }) });
    await this.prisma.idempotencyRecord.update({ where: { id: record.id }, data: { response: { ...stored, submitted } as never } });
    return submitted;
  }
  async agentCreateStatus(actor: Actor, correlationId: string, waitMs = 0) {
    const key = this.apiKey();
    await this.ownedIntent(actor, correlationId);
    const boundedWait = Math.max(0, Math.min(30000, Math.trunc(waitMs)));
    const query = new URLSearchParams({ correlation_id: correlationId, wait_ms: String(boundedWait) });
    return this.request('/v1/status?' + query.toString(), key, { method: 'GET' });
  }
}