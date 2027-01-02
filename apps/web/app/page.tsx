import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { LogoutButton } from './logout-button';
import { NewPaymentForm } from './new-payment-form';

type Payment = {
  id: string;
  reference: string;
  counterparty: string;
  amount: string | number;
  currency: string;
  status: string;
  simulated: boolean;
  riskLevel: string;
  createdAt: string;
};
export default async function Home() {
  const token = (await cookies()).get('axis_session')?.value;
  if (!token) redirect('/login');
  const apiBase = process.env.AXIS_API_URL;
  if (!apiBase) return <main className="auth-shell"><section className="auth-card"><h1>API not configured</h1><p className="muted">Set AXIS_API_URL on the web service to connect the dashboard.</p><LogoutButton /></section></main>;
  let payments: Payment[] = [];
  try {
    const response = await fetch(new URL('/api/v1/payments', apiBase), {
      headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
    });
    if (response.status === 401) redirect('/login');
    if (!response.ok) throw new Error('Payment API unavailable');
    const result = await response.json();
    payments = Array.isArray(result.data) ? result.data : [];
  } catch (error) {
    if (error && typeof error === 'object' && 'digest' in error) throw error;
    return <main className="auth-shell"><section className="auth-card"><h1>Dashboard unavailable</h1><p className="muted">AXIS could not retrieve payment records. Check the API service and try again.</p><LogoutButton /></section></main>;
  }
  const pending = payments.filter((payment) => payment.status === 'PENDING' || payment.status === 'UNDER_REVIEW').length;
  const simulated = payments.filter((payment) => payment.simulated).length;
  const metrics = [
    { label: 'Payment records', value: String(payments.length), note: 'Latest 100 records' },
    { label: 'Awaiting review', value: String(pending), note: 'Pending or under review' },
    { label: 'Simulation records', value: String(simulated), note: 'No real funds moved' },
    { label: 'High risk flags', value: String(payments.filter((p) => p.riskLevel === 'HIGH' || p.riskLevel === 'CRITICAL').length), note: 'Requires policy review' },
  ];
  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">A</span><span>AXIS<small>FINANCIAL OS</small></span></div>
      <nav><a className="active">Overview</a><a href="/confidential-intents">Confidential intents</a><a href="#payments">Payments</a><a href="#payments">Transactions</a><a>Treasury</a><a>Risk intelligence</a><a>Reconciliation</a><a>Analytics</a><a>Audit trail</a><a href={new URL("/api/docs", apiBase).toString()}>Developer API</a></nav>
      <div className="workspace"><span className="avatar">AX</span><span>AXIS workspace<small>Authenticated session</small></span></div>
    </aside>
    <section className="content">
      <header>
        <div><p className="eyebrow">WORKSPACE / OVERVIEW</p><h1>Financial command center</h1><p className="muted">Organization-scoped payment operations and review activity.</p></div>
        <div className="header-actions"><span className="live"><i/> AUTHENTICATED</span><LogoutButton /></div>
      </header>
      <section className="simulation-banner"><strong>SIMULATION ENVIRONMENT</strong><span>Payment records are test data only. AXIS does not transfer or settle real funds.</span></section>
      <section className="welcome"><div><p className="eyebrow">AXIS FINANCIAL INFRASTRUCTURE</p><h2>Clarity across every transaction.</h2><p>Verified workspace access. Transparent payment records.</p></div><div className="welcome-art">AX<span>↗</span></div></section>
      <div className="metric-grid">{metrics.map((metric) => <article className="metric" key={metric.label}><p>{metric.label}</p><strong>{metric.value}</strong><small>{metric.note}</small></article>)}</div>
      <section className="panel" id="payments"><div className="panel-head"><div><h3>Recent payment records</h3><p className="muted">Latest payment records returned by the authenticated API</p></div></div>
        <div className="table-wrap"><table><thead><tr><th>REFERENCE</th><th>COUNTERPARTY</th><th>AMOUNT</th><th>STATUS</th><th>RISK</th><th>CREATED</th></tr></thead>
          <tbody>{payments.map((payment) => <tr key={payment.id}><td>{payment.reference}</td><td>{payment.counterparty}</td><td>{Number(payment.amount).toFixed(2)} {payment.currency}</td><td><span className={`status ${payment.status.toLowerCase().replaceAll('_','-')}`}>{payment.status.replaceAll('_',' ')}</span></td><td>{payment.riskLevel}</td><td>{new Date(payment.createdAt).toLocaleDateString('en-GB')}</td></tr>)}</tbody>
        </table>{payments.length === 0 && <p className="empty-state">No payment records yet. Create a simulated record below to test the workflow.</p>}</div>
      </section>
      <section className="panel new-payment-panel"><div className="panel-head"><div><h3>Create a simulated payment</h3><p className="muted">Available to OWNER, ADMIN and FINANCE roles only.</p></div></div><NewPaymentForm /></section>
      <footer>AXIS FINANCIAL INFRASTRUCTURE <span>INTELLIGENCE · CONTROL · TRUST</span></footer>
    </section>
  </main>;
}
