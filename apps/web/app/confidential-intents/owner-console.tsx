'use client';

import { useEffect, useRef, useState } from 'react';

type OwnerIntent = {
  type: 'agent_create' | 'grant_issue' | 'grant_revoke';
  correlation_id: string;
  agent_id?: string;
  signer?: { type?: string; account_id?: string };
  intent: { standard: string; payload: any };
  preview?: { summary?: string; policy?: unknown; grant?: unknown; [key: string]: unknown };
  expires_at?: string;
};
type Grant = {
  grant_id: string;
  label?: string;
  expires_at?: string | null;
  revoked_at?: string | null;
  credential_type?: string;
};

async function api(path: string, init: RequestInit = {}) {
  const response = await fetch('/api/near-intents/owner/' + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    cache: 'no-store',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message ?? 'AXIS request failed');
  return data;
}

export function OwnerConsole() {
  const connectorRef = useRef<any>(null);
  const walletRef = useRef<any>(null);
  const [accountId, setAccountId] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [agentName, setAgentName] = useState('AXIS Governed Agent');
  const [policyText, setPolicyText] = useState('');
  const [agentId, setAgentId] = useState('');
  const [grantLabel, setGrantLabel] = useState('AXIS assistant');
  const [expiresAt, setExpiresAt] = useState(() => {
    const date = new Date(Date.now() + 7 * 86400000);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [pending, setPending] = useState<OwnerIntent | null>(null);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    return () => { connectorRef.current?.destroy?.(); };
  }, []);

  async function connectWallet() {
    setError(''); setConnecting(true);
    try {
      if (!connectorRef.current) {
        const { NearConnector } = await import('@hot-labs/near-connect');
        const connector = new NearConnector({
          network: 'mainnet',
          features: { signMessage: true, signDelegateActions: true, mainnet: true },
        });
        await connector.whenManifestLoaded;
        connector.on('wallet:signOut', () => {
          walletRef.current = null;
          setAccountId('');
        });
        connectorRef.current = connector;
      }
      const wallet = await connectorRef.current.connect();
      const accounts = await wallet.getAccounts();
      const account = accounts?.[0]?.accountId ?? '';
      if (!account) throw new Error('The connected wallet did not return a NEAR account.');
      walletRef.current = wallet;
      setAccountId(account);
      setStatus('Wallet connected. AXIS will request signatures only for the intent displayed below.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Wallet connection failed.');
    } finally { setConnecting(false); }
  }

  async function createAgent() {
    setError(''); setStatus('');
    if (!accountId) { setError('Connect a NEAR wallet first.'); return; }
    let policy: Record<string, unknown>;
    try {
      policy = JSON.parse(policyText);
      if (!policy || Array.isArray(policy) || typeof policy !== 'object') throw new Error();
    } catch { setError('Enter a valid JSON object for the complete NEAR agent policy.'); return; }
    setBusy(true);
    try {
      const generated = await api('intents', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ name: agentName, owner: { type: 'near', account_id: accountId }, policy }),
      });
      setPending({ ...generated, type: 'agent_create' });
      setStatus('Agent creation intent prepared. Review the preview, then sign in your wallet.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not prepare agent intent.'); }
    finally { setBusy(false); }
  }

  async function issueGrant() {
    setError(''); setStatus('');
    if (!agentId.trim()) { setError('Enter the AXIS agent ID created by this owner.'); return; }
    setBusy(true);
    try {
      const generated = await api('agents/' + encodeURIComponent(agentId) + '/grants', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ label: grantLabel, expires_at: new Date(expiresAt).toISOString() }),
      });
      setPending({ ...generated, type: 'grant_issue', agent_id: agentId });
      setStatus('Grant intent prepared. The secret token is held encrypted by the AXIS API and is never sent to this browser.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not prepare grant.'); }
    finally { setBusy(false); }
  }

  async function loadGrants(targetAgentId = agentId) {
    if (!targetAgentId) return;
    try {
      const data = await api('agents/' + encodeURIComponent(targetAgentId) + '/grants');
      const list = Array.isArray(data) ? data : Array.isArray(data.grants) ? data.grants : [];
      setGrants(list);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load grants.'); }
  }

  async function revokeGrant(grantId: string) {
    setError(''); setStatus(''); setBusy(true);
    try {
      const generated = await api('agents/' + encodeURIComponent(agentId) + '/grants/' + encodeURIComponent(grantId) + '/revoke', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      });
      setPending({ ...generated, type: 'grant_revoke', agent_id: agentId });
      setStatus('Revocation intent prepared. The owner must sign it; the grant is not revoked yet.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not prepare grant revocation.'); }
    finally { setBusy(false); }
  }

  async function signAndSubmit() {
    if (!pending || !walletRef.current) { setError('Connect the NEAR owner wallet first.'); return; }
    setError(''); setBusy(true);
    try {
      if (pending.signer?.account_id && pending.signer.account_id !== accountId) {
        throw new Error('Connected wallet does not match the signer required by this NEAR intent.');
      }
      const intent = pending.intent;
      let signedData: Record<string, unknown>;
      if (intent.standard === 'nep413') {
        const nonce = Uint8Array.from(atob(intent.payload.nonce), (character) => character.charCodeAt(0));
        const signed = await walletRef.current.signMessage({ ...intent.payload, nonce });
        signedData = { ...intent, public_key: signed.publicKey, signature: signed.signature };
      } else if (intent.standard === 'nep366') {
        const signed = await walletRef.current.signDelegateActions({ delegateActions: [intent.payload] });
        if (!signed?.signedDelegateActions?.[0]) throw new Error('Wallet did not return a signed delegate action.');
        signedData = { ...intent, signed_delegate: signed.signedDelegateActions[0] };
      } else {
        throw new Error('This console currently supports NEAR nep413 and nep366 owner intents only.');
      }
      await api('intents/' + encodeURIComponent(pending.correlation_id) + '/submit', {
        method: 'POST',
        body: JSON.stringify({ signed_data: signedData }),
      });
      setStatus('Signature submitted. Waiting for NEAR Agent API status…');
      const result = await api('intents/' + encodeURIComponent(pending.correlation_id) + '/status?wait_ms=30000');
      setStatus('NEAR intent status: ' + String(result.status ?? 'UNKNOWN') + (result.failure_code ? ' · ' + result.failure_code : ''));
      if (result.status === 'SUCCESS' && pending.type === 'agent_create') {
        const createdAgentId = result.agent_id ?? result.details?.agent_id;
        if (typeof createdAgentId === 'string') {
          setAgentId(createdAgentId);
          setStatus('Agent created successfully: ' + createdAgentId + '. You can now issue a grant.');
        }
      }
      if (result.status === 'SUCCESS' && pending.type === 'grant_issue') {
        setStatus('Grant issued successfully. The grant token remains encrypted on the API and is not shown in the browser.');
        await loadGrants(pending.agent_id ?? agentId);
      }
      if (result.status === 'SUCCESS' && pending.type === 'grant_revoke') {
        setStatus('Grant revocation confirmed by NEAR. Refreshing grant list.');
        await loadGrants(pending.agent_id ?? agentId);
      }
      if (result.status === 'FAILED') setError('NEAR rejected the intent: ' + String(result.failure_code ?? 'no failure code returned'));
      if (result.status === 'SUCCESS' || result.status === 'FAILED') setPending(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Wallet signing or submission failed.'); }
    finally { setBusy(false); }
  }

  async function refreshStatus() {
    if (!pending) return;
    setBusy(true); setError('');
    try {
      const result = await api('intents/' + encodeURIComponent(pending.correlation_id) + '/status?wait_ms=30000');
      setStatus('NEAR intent status: ' + String(result.status ?? 'UNKNOWN'));
      if (result.status === 'SUCCESS' && pending.type === 'agent_create') {
        const createdAgentId = result.agent_id ?? result.details?.agent_id;
        if (typeof createdAgentId === 'string') setAgentId(createdAgentId);
      }
      if (result.status === 'SUCCESS' && pending.type !== 'agent_create') await loadGrants(pending.agent_id ?? agentId);
      if (result.status === 'SUCCESS' || result.status === 'FAILED') setPending(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not refresh intent status.'); }
    finally { setBusy(false); }
  }

  const preview = pending?.preview;

  return <section className="owner-console">
    <div className="owner-console-head">
      <div><span className="conf-kicker">OWNER AUTHORIZATION</span><h2>NEAR wallet & grant control</h2><p>Owner signatures are requested in your NEAR wallet. API credentials and grant tokens never enter the browser.</p></div>
      <div className="owner-wallet-state">{accountId ? <><strong>CONNECTED</strong><span>{accountId}</span></> : <strong>WALLET NOT CONNECTED</strong>}</div>
    </div>
    <button type="button" onClick={connectWallet} disabled={connecting || busy}>{connecting ? 'Connecting…' : accountId ? 'Reconnect NEAR wallet' : 'Connect NEAR wallet'}</button>
    <div className="owner-console-grid">
      <article className="owner-action-card">
        <span className="conf-kicker">01 · CREATE AGENT</span><h3>Owner-signed agent creation</h3>
        <label>Agent name<input value={agentName} maxLength={80} onChange={(e) => setAgentName(e.target.value)} /></label>
        <label>Complete agent policy JSON<textarea rows={6} value={policyText} onChange={(e) => setPolicyText(e.target.value)} placeholder='Paste the complete policy JSON required by NEAR Agent API.' /></label>
        <button type="button" onClick={createAgent} disabled={busy || !accountId}>Prepare agent intent</button>
      </article>
      <article className="owner-action-card">
        <span className="conf-kicker">02 · ISSUE GRANT</span><h3>Authorize one agent credential</h3>
        <label>Agent ID<input value={agentId} onChange={(e) => setAgentId(e.target.value)} placeholder="Created agent ID" /></label>
        <label>Grant label<input value={grantLabel} maxLength={64} onChange={(e) => setGrantLabel(e.target.value)} /></label>
        <label>Grant expiry<input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></label>
        <button type="button" onClick={issueGrant} disabled={busy || !agentId}>Prepare grant issue</button>
        <button className="owner-secondary" type="button" onClick={() => loadGrants()} disabled={busy || !agentId}>Refresh grants</button>
      </article>
    </div>
    {pending && <article className="owner-pending">
      <span className="conf-kicker">SIGNATURE REQUIRED · {pending.type.toUpperCase()}</span>
      <h3>{pending.preview?.summary ?? 'Review this owner intent'}</h3>
      {preview && preview.policy != null ? <details><summary>Review complete policy</summary><pre>{JSON.stringify(preview.policy, null, 2)}</pre></details> : null}
      {preview && preview.grant != null ? <details open><summary>Review grant terms</summary><pre>{JSON.stringify(preview.grant, null, 2)}</pre></details> : null}
      <details><summary>Intent payload and signing standard: {pending.intent.standard}</summary><pre>{JSON.stringify(pending.intent.payload, null, 2)}</pre></details>
      <p className="owner-warning">Confirm the same action and terms in your wallet. AXIS sends the wallet's signature without rebuilding the payload. Intent expires: {pending.expires_at ?? 'provider-defined'}.</p>
      <div className="owner-button-row"><button type="button" onClick={signAndSubmit} disabled={busy || !accountId}>{busy ? 'Processing…' : 'Sign in NEAR wallet & submit'}</button><button type="button" className="owner-secondary" onClick={refreshStatus} disabled={busy}>Check status</button></div>
    </article>}
    {grants.length > 0 && <article className="owner-grants"><span className="conf-kicker">AGENT CREDENTIALS</span><h3>Grant inventory</h3><div className="table-wrap"><table><thead><tr><th>LABEL</th><th>GRANT ID</th><th>EXPIRES</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{grants.map((grant) => <tr key={grant.grant_id}><td>{grant.label ?? '—'}</td><td>{grant.grant_id}</td><td>{grant.expires_at ? new Date(grant.expires_at).toLocaleString() : '—'}</td><td>{grant.revoked_at ? 'REVOKED' : 'ACTIVE / CHECK EXPIRY'}</td><td>{grant.revoked_at ? '—' : <button className="owner-danger" type="button" disabled={busy} onClick={() => revokeGrant(grant.grant_id)}>Prepare revoke</button>}</td></tr>)}</tbody></table></div><p className="owner-muted">A revoke button only prepares an owner intent. The grant remains active until the owner signs and NEAR confirms SUCCESS.</p></article>}
    {status && <p className="owner-status" role="status">{status}</p>}
    {error && <p className="auth-error" role="alert">{error}</p>}
    <p className="owner-muted">This feature is gated by server-side provider eligibility. Mainnet owner signing is not a sandbox transaction. Do not fund agents or enable provider access until compliance screening, wallet verification and security review are complete.</p>
  </section>;
}
