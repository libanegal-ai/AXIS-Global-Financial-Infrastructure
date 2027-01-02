import { OwnerConsole } from './owner-console';

export const metadata = {
  title: 'Confidential Intents | AXIS',
  description: 'Governed confidential-intent workflow and eligibility status.',
};
const stages = [
  { n: '01', title: 'Agent intent', detail: 'An agent proposes a bounded action. It receives no signing authority.' },
  { n: '02', title: 'Policy evaluation', detail: 'Jurisdiction, amount, daily budget, asset pair and recipient are checked.' },
  { n: '03', title: 'Human authorization', detail: 'Distinct OWNER / APPROVER identities authorize the intent.' },
  { n: '04', title: 'Wallet-owner signing', detail: 'A separate signing boundary must authorize any live transaction.' },
  { n: '05', title: 'Confidential execution', detail: 'NEAR Agent API supports owner-governed confidential agent balances; AXIS currently exposes gated dry-quote adapters only.' },
  { n: '06', title: 'Independent verification', detail: 'Destination-chain evidence must confirm amount, recipient and finality.' },
];
export default function ConfidentialIntentsPage() {
  return <main className="conf-shell">
    <header className="conf-top"><a className="conf-brand" href="/"> <span className="brand-mark">A</span> AXIS <small>GOVERNED FINANCIAL INFRASTRUCTURE</small></a><a className="conf-back" href="/">← Workspace</a></header>
    <section className="conf-hero">
      <div className="conf-kicker">PRIVACY HACKATHON · NEAR INTENTS</div>
      <h1>Confidential execution.<br/><em>Governed by design.</em></h1>
      <p>AXIS separates agent intent from financial authority, then requires independent evidence before any payment can be called settled.</p>
      <div className="conf-pills"><span>POLICY-FIRST</span><span>HUMAN-APPROVED</span><span>VERIFIABLE SETTLEMENT</span></div>
    </section>
    <section className="conf-alert"><div className="conf-alert-icon">!</div><div><strong>Provider eligibility — UK operator configuration</strong><p>AXIS is configured for its stated UK-incorporated operator. This is not automatic NEAR approval: the contracting entity must complete provider onboarding, and restricted end-users must be screened and blocked separately. This demo does not attempt a live NEAR quote or transaction.</p><a href="https://docs.near-intents.org/security-compliance/restricted-jurisdictions" target="_blank" rel="noreferrer">Review NEAR's official policy ↗</a></div></section>
    <section className="conf-section"><div className="conf-section-head"><div><span className="conf-kicker">CONTROL PLANE</span><h2>Six trust boundaries. One accountable flow.</h2></div><span className="conf-status"><i/> POLICY DEMO</span></div>
      <div className="conf-stage-grid">{stages.map((stage)=><article className="conf-stage" key={stage.n}><span>{stage.n}</span><h3>{stage.title}</h3><p>{stage.detail}</p></article>)}</div>
    </section>
    <section className="conf-section conf-owner-section"><OwnerConsole /></section>
    <section className="conf-bottom-grid">
      <article className="conf-card"><span className="conf-kicker">IMPLEMENTED IN THIS BRANCH</span><h2>Governance controls</h2><ul><li>Per-intent and daily spend limits</li><li>Exact recipient allowlist</li><li>Distinct human approvals</li><li>Initiator self-approval rejection</li><li>Fail-closed policy configuration</li><li>1Click dry-quote adapter</li><li>Agent API confidential dry-swap adapter</li><li>Provider eligibility fail-closed gate</li></ul></article>
      <article className="conf-card conf-card-dark"><span className="conf-kicker">NOT ENABLED</span><h2>Live execution gates</h2><ul><li>NEAR partner approval and API credentials</li><li>Owner-signed agent creation and grant issuance</li><li>Wallet-owner signing flow</li><li>Atomic spend reservation and idempotency</li><li>Deposit, refund and retry state machine</li><li>Independent chain settlement verifier</li><li>External security review</li></ul></article>
    </section>
    <footer className="conf-footer"><span>AXIS · INTELLIGENCE THAT ACTS WITHIN POLICY</span><span>NO LIVE FUNDS · NO PROVIDER REQUEST · NO SETTLEMENT CLAIM</span></footer>
  </main>;
}
