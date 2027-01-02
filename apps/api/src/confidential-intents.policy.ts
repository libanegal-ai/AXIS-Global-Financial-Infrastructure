/**
 * AXIS confidential-intent safety boundary.
 * Fail-closed: prepares a 1Click preview only; never signs or submits a transfer.
 * NEAR's published restricted-jurisdiction policy currently lists Somalia.
 */
export type IntentActor = { id: string; role: 'AGENT' | 'OWNER' | 'APPROVER' };
export type IntentPolicy = { maxTransactionAmount: number; dailyLimit: number; allowedRecipients: string[]; requiredApprovals: number };
export type IntentRequest = {
  actor: IntentActor; approvers: IntentActor[]; jurisdiction: string; recipient: string;
  amount: number; dailySpent: number; originAsset: string; destinationAsset: string;
  refundTo: string; deadline: string; policy: IntentPolicy;
};
export class IntentPolicyError extends Error {
  constructor(public readonly code: string, message: string) { super(message); this.name = 'IntentPolicyError'; }
}
const RESTRICTED_JURISDICTIONS = new Set([
  'BY','CF','CU','CD','HT','IR','IQ','KW','LB','LY','ML','MM','KP','PG','RU','SO','SS','SD','SY','VE','YE',
]);
export function assertJurisdictionEligible(countryCode: string): void {
  const code = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) throw new IntentPolicyError('JURISDICTION_UNKNOWN', 'A valid ISO-3166-1 alpha-2 code is required.');
  if (RESTRICTED_JURISDICTIONS.has(code)) throw new IntentPolicyError('JURISDICTION_RESTRICTED', 'NEAR Intents is unavailable in this jurisdiction. No provider request was sent.');
}
export function evaluateIntentPolicy(input: IntentRequest): { approved: true; approvalCount: number } {
  assertJurisdictionEligible(input.jurisdiction);
  const p = input.policy;
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new IntentPolicyError('INVALID_AMOUNT', 'Amount must be positive and finite.');
  if (!Number.isFinite(input.dailySpent) || input.dailySpent < 0) throw new IntentPolicyError('INVALID_DAILY_SPEND', 'Daily spend must be non-negative.');
  if (input.amount > p.maxTransactionAmount) throw new IntentPolicyError('TRANSACTION_LIMIT_EXCEEDED', 'Per-intent limit exceeded.');
  if (input.dailySpent + input.amount > p.dailyLimit) throw new IntentPolicyError('DAILY_LIMIT_EXCEEDED', 'Daily budget exceeded.');
  if (!p.allowedRecipients.includes(input.recipient)) throw new IntentPolicyError('RECIPIENT_NOT_ALLOWED', 'Recipient is not allowlisted.');
  if (!input.originAsset || !input.destinationAsset || input.originAsset === input.destinationAsset) throw new IntentPolicyError('INVALID_ASSET_PAIR', 'Distinct origin and destination assets are required.');
  if (!input.refundTo.trim()) throw new IntentPolicyError('REFUND_ADDRESS_REQUIRED', 'Refund destination is required.');
  const approverIds = [...new Set(input.approvers.filter((a) => a.role === 'OWNER' || a.role === 'APPROVER').map((a) => a.id))];
  if (approverIds.includes(input.actor.id)) throw new IntentPolicyError('SELF_APPROVAL_FORBIDDEN', 'The initiating actor cannot approve its own intent.');
  if (approverIds.length < p.requiredApprovals) throw new IntentPolicyError('APPROVAL_REQUIRED', 'Distinct human approvals are required.');
  return { approved: true, approvalCount: approverIds.length };
}
export function buildConfidentialQuotePreview(input: Pick<IntentRequest,'originAsset'|'destinationAsset'|'amount'|'recipient'|'refundTo'|'deadline'>) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new IntentPolicyError('INVALID_AMOUNT', 'Amount must be positive and finite.');
  return {
    dry: true, swapType: 'EXACT_INPUT' as const, originAsset: input.originAsset,
    destinationAsset: input.destinationAsset, amount: String(input.amount), depositType: 'INTENTS' as const,
    recipient: input.recipient, recipientType: 'CONFIDENTIAL_INTENTS' as const,
    refundTo: input.refundTo, refundType: 'INTENTS' as const, confidentiality: 'basic' as const,
    slippageTolerance: 50, deadline: input.deadline,
  };
}
