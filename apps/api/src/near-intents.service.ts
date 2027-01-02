import { BadRequestException, ForbiddenException, GatewayTimeoutException, Injectable, ServiceUnavailableException } from '@nestjs/common';

const ONE_CLICK_BASE = 'https://1click.chaindefuser.com';
const AGENT_API_BASE = 'https://api.agentsonintents.com';

export type OneClickQuoteInput = {
  swapType: 'EXACT_INPUT';
  originAsset: string;
  destinationAsset: string;
  amount: string;
  depositType: 'ORIGIN_CHAIN' | 'INTENTS';
  recipient: string;
  recipientType: 'CONFIDENTIAL_INTENTS';
  refundTo: string;
  refundType: 'INTENTS' | 'ORIGIN_CHAIN';
  confidentiality: 'basic';
  slippageTolerance: number;
  deadline: string;
};

export type AgentSwapQuoteInput = {
  origin_asset: string;
  destination_asset: string;
  amount: string;
  min_amount_out?: string;
};

export function assertNearProviderEligibility(config: {
  enabled: string | undefined;
  userEligibilityVerified: string | undefined;
  operatorJurisdiction: string | undefined;
}): void {
  const jurisdiction = (config.operatorJurisdiction ?? 'GB').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(jurisdiction)) {
    throw new ForbiddenException('NEAR provider access is blocked: operator jurisdiction is unknown.');
  }
  const restricted = new Set([
    'BY','CF','CU','CD','HT','IR','IQ','KW','LB','LY','ML','MM','KP','PG','RU','SO','SS','SD','SY','VE','YE',
  ]);
  if (restricted.has(jurisdiction)) {
    throw new ForbiddenException('NEAR Intents is unavailable in the configured operator jurisdiction. No provider request was sent.');
  }
  if (config.enabled !== 'true' || config.userEligibilityVerified !== 'true') {
    throw new ForbiddenException('NEAR provider access is disabled until provider approval and end-user eligibility are verified.');
  }
}

function assertAmount(value: string): void {
  if (typeof value !== 'string' || !/^[1-9][0-9]*$/.test(value)) {
    throw new BadRequestException('Amount must be a positive integer string in the token atomic unit.');
  }
}

function assertFutureDeadline(value: string): void {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || timestamp <= Date.now()) {
    throw new BadRequestException('A valid future ISO-8601 deadline is required.');
  }
}

@Injectable()
export class NearIntentsService {
  private assertEligible(): void {
    assertNearProviderEligibility({
      enabled: process.env.NEAR_INTENTS_PROVIDER_ENABLED,
      userEligibilityVerified: process.env.NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED,
      operatorJurisdiction: process.env.NEAR_INTENTS_OPERATOR_JURISDICTION,
    });
  }

  private async requestJson(url: string, init: RequestInit): Promise<unknown> {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(12_000) });
      const body = await response.text();
      let parsed: unknown;
      try { parsed = body ? JSON.parse(body) : {}; } catch { parsed = { message: 'Provider returned a non-JSON response.' }; }
      if (!response.ok) {
        throw new ServiceUnavailableException({
          message: 'NEAR provider request failed.',
          providerStatus: response.status,
          providerResponse: parsed,
        });
      }
      return parsed;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      throw new GatewayTimeoutException('NEAR provider request timed out or could not be reached.');
    }
  }

  async oneClickTokens(): Promise<unknown> {
    this.assertEligible();
    return this.requestJson(`${ONE_CLICK_BASE}/v0/tokens`, { method: 'GET' });
  }

  async oneClickDryQuote(input: OneClickQuoteInput): Promise<unknown> {
    this.assertEligible();
    const token = process.env.NEAR_INTENTS_1CLICK_JWT;
    if (!token) throw new ServiceUnavailableException('NEAR_INTENTS_1CLICK_JWT is not configured on the server.');
    assertAmount(input.amount);
    if (!input.originAsset?.trim() || !input.destinationAsset?.trim() || input.originAsset === input.destinationAsset) {
      throw new BadRequestException('Distinct supported originAsset and destinationAsset values are required.');
    }
    if (!input.recipient?.trim() || !input.refundTo?.trim()) throw new BadRequestException('Recipient and refundTo are required.');
    if (!Number.isInteger(input.slippageTolerance) || input.slippageTolerance < 1 || input.slippageTolerance > 5000) {
      throw new BadRequestException('slippageTolerance must be an integer from 1 to 5000 basis points.');
    }
    assertFutureDeadline(input.deadline);
    const payload = { ...input, dry: true, recipientType: 'CONFIDENTIAL_INTENTS' as const, confidentiality: 'basic' as const };
    return this.requestJson(`${ONE_CLICK_BASE}/v0/quote`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
  }

  async agentNetwork(): Promise<unknown> {
    this.assertEligible();
    return this.requestJson(`${AGENT_API_BASE}/v1/network`, { method: 'GET' });
  }

  async agentTokens(): Promise<unknown> {
    this.assertEligible();
    return this.requestJson(`${AGENT_API_BASE}/v1/tokens`, { method: 'GET' });
  }

  async agentDrySwapQuote(agentId: string, input: AgentSwapQuoteInput): Promise<unknown> {
    this.assertEligible();
    const apiKey = process.env.NEAR_INTENTS_AGENT_API_KEY;
    if (!apiKey) throw new ServiceUnavailableException('NEAR_INTENTS_AGENT_API_KEY is not configured on the server.');
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(agentId)) throw new BadRequestException('Invalid NEAR agent ID.');
    assertAmount(input.amount);
    if (!input.origin_asset?.trim() || !input.destination_asset?.trim() || input.origin_asset === input.destination_asset) {
      throw new BadRequestException('Distinct origin_asset and destination_asset values are required.');
    }
    const payload = { ...input, dry: true, confidential: true };
    return this.requestJson(`${AGENT_API_BASE}/v1/agents/${encodeURIComponent(agentId)}/swap`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify(payload),
    });
  }
}
