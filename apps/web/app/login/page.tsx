'use client';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok) { setError(data.message ?? 'Unable to sign in'); return; }
      router.replace('/'); router.refresh();
    } catch { setError('Could not connect to AXIS. Try again.'); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell">
    <section className="auth-card">
      <div className="brand auth-brand"><span className="brand-mark">A</span><span>AXIS<small>FINANCIAL OS</small></span></div>
      <p className="eyebrow">SECURE WORKSPACE ACCESS</p>
      <h1>Welcome back.</h1>
      <p className="muted">Sign in to your organization’s financial operations workspace.</p>
      <form onSubmit={submit} className="auth-form">
        <label htmlFor="email">Work email</label>
        <input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" required minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'}</button>
      </form>
      <p className="auth-foot">Protected by organization-scoped access controls. Payment functions are currently in simulation mode.</p>
    </section>
  </main>;
}