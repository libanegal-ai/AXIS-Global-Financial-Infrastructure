/**
 * AXIS confidential-intent safety boundary.
 * Fail-closed: prepares a 1Click preview only; never signs or submits a transfer.
 * Jurisdiction policy must be refreshed against NEAR's official policy before release.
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
function assertPolicyConfiguration(policy: IntentPolicy): void {
  if (!policy || typeof policy !== 'object' || !Number.isFinite(policy.maxTransactionAmount) || policy.maxTransactionAmount <= 0 ||
      !Number.isFinite(policy.dailyLimit) || policy.dailyLimit <= 0 ||
      !Number.isInteger(policy.requiredApprovals) || policy.requiredApprovals < 1 ||
      !Array.isArray(policy.allowedRecipients) || policy.allowedRecipients.length === 0 ||
      policy.allowedRecipients.some((recipient) => typeof recipient !== 'string' || recipient.trim().length === 0)) {
    throw new IntentPolicyError('INVALID_POLICY', 'Policy limits, recipient allowlist, and approval threshold must be valid and fail-closed.');
  }
}
export function evaluateIntentPolicy(input: IntentRequest): { approved: true; approvalCount: number } {
  assertJurisdictionEligible(input.jurisdiction);
  assertPolicyConfiguration(input.policy);
  if (!input.actor?.id?.trim()) throw new IntentPolicyError('INVALID_ACTOR', 'A valid initiating actor is required.');
  const p = input.policy;
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new IntentPolicyError('INVALID_AMOUNT', 'Amount must be positive and finite.');
  if (!Number.isFinite(input.dailySpent) || input.dailySpent < 0) throw new IntentPolicyError('INVALID_DAILY_SPEND', 'Daily spend must be non-negative.');
  if (input.amount > p.maxTransactionAmount) throw new IntentPolicyError('TRANSACTION_LIMIT_EXCEEDED', 'Per-intent limit exceeded.');
  if (input.dailySpent + input.amount > p.dailyLimit) throw new IntentPolicyError('DAILY_LIMIT_EXCEEDED', 'Daily budget exceeded.');
  if (!p.allowedRecipients.includes(input.recipient)) throw new IntentPolicyError('RECIPIENT_NOT_ALLOWED', 'Recipient is not allowlisted.');
  if (!input.originAsset?.trim() || !input.destinationAsset?.trim() || input.originAsset === input.destinationAsset) throw new IntentPolicyError('INVALID_ASSET_PAIR', 'Distinct origin and destination assets are required.');
  if (!input.refundTo?.trim()) throw new IntentPolicyError('REFUND_ADDRESS_REQUIRED', 'Refund destination is required.');
  if (!Array.isArray(input.approvers)) throw new IntentPolicyError('INVALID_APPROVALS', 'Approvals must be supplied as a list.');
  const approverIds = [...new Set(input.approvers
    .filter((a) => a && (a.role === 'OWNER' || a.role === 'APPROVER') && typeof a.id === 'string' && a.id.trim().length > 0)
    .map((a) => a.id))];
  if (approverIds.includes(input.actor.id)) throw new IntentPolicyError('SELF_APPROVAL_FORBIDDEN', 'The initiating actor cannot approve its own intent.');
  if (approverIds.length < p.requiredApprovals) throw new IntentPolicyError('APPROVAL_REQUIRED', 'Distinct human approvals are required.');
  return { approved: true, approvalCount: approverIds.length };
}
export function buildConfidentialQuotePreview(input: Pick<IntentRequest,'originAsset'|'destinationAsset'|'amount'|'recipient'|'refundTo'|'deadline'>) {
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new IntentPolicyError('INVALID_AMOUNT', 'Amount must be positive and finite.');
  if (!input.originAsset?.trim() || !input.destinationAsset?.trim() || input.originAsset === input.destinationAsset) throw new IntentPolicyError('INVALID_ASSET_PAIR', 'Distinct origin and destination assets are required.');
  if (!input.recipient?.trim() || !input.refundTo?.trim()) throw new IntentPolicyError('INVALID_DESTINATION', 'Recipient and refund destination are required.');
  if (!Number.isFinite(Date.parse(input.deadline)) || Date.parse(input.deadline) <= Date.now()) throw new IntentPolicyError('INVALID_DEADLINE', 'A valid future deadline is required.');
  return {
    dry: true, swapType: 'EXACT_INPUT' as const, originAsset: input.originAsset,
    destinationAsset: input.destinationAsset, amount: String(input.amount), depositType: 'INTENTS' as const,
    recipient: input.recipient, recipientType: 'CONFIDENTIAL_INTENTS' as const,
    refundTo: input.refundTo, refundType: 'INTENTS' as const, confidentiality: 'basic' as const,
    slippageTolerance: 50, deadline: input.deadline,
  };
}
