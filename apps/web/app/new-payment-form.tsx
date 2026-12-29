'use client';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
export function NewPaymentForm() {
  const router = useRouter();
  const [counterparty, setCounterparty] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) { setError('Enter a valid amount greater than zero.'); return; }
    setBusy(true);
    const requestKey = idempotencyKey || crypto.randomUUID();
    setIdempotencyKey(requestKey);
    try {
      const response = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestKey },
        body: JSON.stringify({ counterparty, amount: numericAmount, currency }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.message ?? 'Payment request could not be created.'); return; }
      setCounterparty(''); setAmount(''); setIdempotencyKey(''); router.refresh();
    } catch { setError('Could not connect to the AXIS API.'); }
    finally { setBusy(false); }
  }
  return <form className="payment-form" onSubmit={submit}>
    <label>Counterparty<input required minLength={2} maxLength={120} value={counterparty} onChange={(event) => { setCounterparty(event.target.value); setIdempotencyKey(''); }} placeholder="Company or recipient" /></label>
    <label>Amount<input required type="number" min="0.01" step="0.0001" value={amount} onChange={(event) => { setAmount(event.target.value); setIdempotencyKey(''); }} placeholder="0.00" /></label>
    <label>Currency<select value={currency} onChange={(event) => { setCurrency(event.target.value); setIdempotencyKey(''); }}><option>USD</option><option>EUR</option><option>GBP</option><option>JPY</option><option>KES</option><option>SOS</option></select></label>
    <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create simulated record'}</button>
    {error && <p className="auth-error" role="alert">{error}</p>}
  </form>;
}