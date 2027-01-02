import { assertJurisdictionEligible, buildConfidentialQuotePreview, evaluateIntentPolicy, IntentPolicyError } from './confidential-intents.policy';
const base = {
 actor:{id:'agent-1',role:'AGENT' as const}, approvers:['owner-1','approver-2'], jurisdiction:'GB',
 recipient:'receiver.near', amount:10, dailySpent:20, originAsset:'nep141:usdt.near',
 destinationAsset:'nep141:usdc.near', refundTo:'owner.near', deadline:'2027-01-10T00:00:00.000Z',
 policy:{maxTransactionAmount:100,dailyLimit:100,allowedRecipients:['receiver.near'],requiredApprovals:2},
};
describe('AXIS confidential intent policy',()=>{
 it('allows a compliant intent with distinct approvals',()=>expect(evaluateIntentPolicy(base)).toEqual({approved:true,approvalCount:2}));
 it('blocks Somalia before any provider call',()=>{expect(()=>assertJurisdictionEligible('SO')).toThrow(expect.objectContaining({code:'JURISDICTION_RESTRICTED'}));expect(()=>evaluateIntentPolicy({...base,jurisdiction:'SO'})).toThrow(IntentPolicyError);});
 it('rejects agent self-approval',()=>expect(()=>evaluateIntentPolicy({...base,approvers:['agent-1','owner-1']})).toThrow(expect.objectContaining({code:'SELF_APPROVAL_FORBIDDEN'})));
 it('rejects recipients outside the allowlist',()=>expect(()=>evaluateIntentPolicy({...base,recipient:'attacker.near'})).toThrow(expect.objectContaining({code:'RECIPIENT_NOT_ALLOWED'})));
 it('enforces transaction and daily limits',()=>{expect(()=>evaluateIntentPolicy({...base,amount:101})).toThrow(expect.objectContaining({code:'TRANSACTION_LIMIT_EXCEEDED'}));expect(()=>evaluateIntentPolicy({...base,dailySpent:95})).toThrow(expect.objectContaining({code:'DAILY_LIMIT_EXCEEDED'}));});
 it('builds a dry confidential quote preview, never a live order',()=>{const q=buildConfidentialQuotePreview(base);expect(q.dry).toBe(true);expect(q.recipientType).toBe('CONFIDENTIAL_INTENTS');expect(q.confidentiality).toBe('basic');});
});
