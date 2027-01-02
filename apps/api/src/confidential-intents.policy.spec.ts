import { assertJurisdictionEligible, buildConfidentialQuotePreview, evaluateIntentPolicy, IntentPolicyError } from './confidential-intents.policy';
const base = {
 actor:{id:'agent-1',role:'AGENT' as const},
 approvers:[{id:'owner-1',role:'OWNER' as const},{id:'approver-2',role:'APPROVER' as const}],
 jurisdiction:'GB', recipient:'receiver.near', amount:10, dailySpent:20,
 originAsset:'nep141:usdt.near', destinationAsset:'nep141:usdc.near',
 refundTo:'owner.near', deadline:'2027-01-10T00:00:00.000Z',
 policy:{maxTransactionAmount:100,dailyLimit:100,allowedRecipients:['receiver.near'],requiredApprovals:2},
};
describe('AXIS confidential intent policy',()=>{
 it('allows a compliant intent with distinct human approvals',()=>expect(evaluateIntentPolicy(base)).toEqual({approved:true,approvalCount:2}));
 it('blocks Somalia before any provider call',()=>{expect(()=>assertJurisdictionEligible('SO')).toThrow('NEAR Intents is unavailable');expect(()=>evaluateIntentPolicy({...base,jurisdiction:'SO'})).toThrow(IntentPolicyError);});
 it('rejects malformed or unknown jurisdiction codes',()=>expect(()=>evaluateIntentPolicy({...base,jurisdiction:'???'})).toThrow('ISO-3166-1')));
 it('does not count agent roles or duplicate identities as human approvals',()=>{expect(()=>evaluateIntentPolicy({...base,approvers:[{id:'owner-1',role:'OWNER'},{id:'owner-1',role:'APPROVER'},{id:'agent-2',role:'AGENT'}]})).toThrow('Distinct human approvals');});
 it('rejects malformed approval payloads',()=>expect(()=>evaluateIntentPolicy({...base,approvers:undefined as any})).toThrow('Approvals must be supplied'));
 it('rejects initiator self-approval',()=>expect(()=>evaluateIntentPolicy({...base,approvers:[{id:'agent-1',role:'OWNER'},{id:'owner-1',role:'OWNER'}]})).toThrow('cannot approve its own intent'));
 it('rejects recipients outside the allowlist',()=>expect(()=>evaluateIntentPolicy({...base,recipient:'attacker.near'})).toThrow('not allowlisted'));
 it('enforces transaction and daily limits',()=>{expect(()=>evaluateIntentPolicy({...base,amount:101})).toThrow('Per-intent limit exceeded');expect(()=>evaluateIntentPolicy({...base,dailySpent:95})).toThrow('Daily budget exceeded');});
 it('fails closed on a zero-approval or invalid-limit policy',()=>{expect(()=>evaluateIntentPolicy({...base,policy:{...base.policy,requiredApprovals:0}})).toThrow('must be valid');expect(()=>evaluateIntentPolicy({...base,policy:{...base.policy,maxTransactionAmount:0}})).toThrow('must be valid');});
 it('requires a non-empty recipient allowlist',()=>expect(()=>evaluateIntentPolicy({...base,policy:{...base.policy,allowedRecipients:[]}})).toThrow('must be valid'));
 it('rejects non-finite amounts and negative daily spend',()=>{expect(()=>evaluateIntentPolicy({...base,amount:Number.NaN})).toThrow('positive and finite');expect(()=>evaluateIntentPolicy({...base,dailySpent:-1})).toThrow('non-negative');});
 it('rejects identical assets and missing refund destinations',()=>{expect(()=>evaluateIntentPolicy({...base,destinationAsset:base.originAsset})).toThrow('Distinct origin');expect(()=>evaluateIntentPolicy({...base,refundTo:' '})).toThrow('Refund destination');});
 it('builds a dry confidential quote preview, never a live order',()=>{const q=buildConfidentialQuotePreview(base);expect(q.dry).toBe(true);expect(q.recipientType).toBe('CONFIDENTIAL_INTENTS');expect(q.confidentiality).toBe('basic');});
 it('rejects an expired or malformed quote deadline',()=>{expect(()=>buildConfidentialQuotePreview({...base,deadline:'invalid'})).toThrow('future deadline');expect(()=>buildConfidentialQuotePreview({...base,deadline:'2020-01-01T00:00:00.000Z'})).toThrow('future deadline');});
});
