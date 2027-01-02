# AXIS × NEAR — owner signing and grant lifecycle

**Status:** backend intent preparation, submission, status reconciliation, encrypted token-grant custody, grant listing and revoke preparation are implemented on this branch. The web console uses NEAR Connect for owner wallet signing. Provider access remains disabled by default. This is not partner approval, compliance clearance, a security audit or production readiness.

## Owner signing flow

The AXIS web console at `/confidential-intents` uses `@hot-labs/near-connect` and targets NEAR mainnet, matching the current Agent API beta. It supports these NEAR owner signing standards:

- `nep366`: `wallet.signDelegateActions({ delegateActions: [intent.payload] })`; AXIS submits the wallet-returned signed delegate action.
- `nep413`: `wallet.signMessage({ ...intent.payload, nonce })`; AXIS submits the wallet-returned public key and signature.

The console displays the provider preview and the exact payload before the owner is prompted. It never reconstructs the payload. The wallet's returned signature is sent to AXIS's same-origin authenticated route; the browser never receives the partner API key or grant token.

## AXIS routes

All routes require an authenticated AXIS session and OWNER or ADMIN role.

| Route | Purpose |
|---|---|
| POST /api/v1/near-intents/agent/owner/intents | Prepare an agent_create intent |
| POST /api/v1/near-intents/agent/owner/intents/{correlationId}/submit | Submit wallet-produced signed_data |
| GET /api/v1/near-intents/agent/owner/intents/{correlationId}/status | Poll status and link successful agent creation to its owner |
| POST /api/v1/near-intents/agent/owner/agents/{agentId}/grants | Prepare grant_issue |
| GET /api/v1/near-intents/agent/owner/agents/{agentId}/grants | List provider grants for an owner-linked agent |
| POST /api/v1/near-intents/agent/owner/agents/{agentId}/grants/{grantId}/revoke | Prepare grant_revoke |

Every generated correlation is scoped to the authenticated actor and organization. Grant actions require an agent linked to the same owner. The web server proxies the HttpOnly AXIS session cookie to the API; no bearer token is read by browser JavaScript.

## Grant token custody

Following NEAR's documented token-grant model:

1. The API generates a fresh `ngt_` token from 32 cryptographically random bytes.
2. It computes SHA-256 over the token; only that commitment is sent in the `grant_issue` intent.
3. The raw token is encrypted using AES-256-GCM before being stored only on the owner-correlation record; the separate idempotency-key record contains no token envelope.
4. Pending intent records expire after 24 hours. A best-effort hourly API cleanup scrubs encrypted tokens from expired correlation records; successful/failed grant status also removes the pending copy immediately.
5. Only after NEAR reports `SUCCESS` is the grant ID associated with the encrypted token.
6. The token is never returned to the browser, logged, placed in an audit event or sent to NEAR at issuance time.
7. A successful owner-signed revoke clears the encrypted token envelope from the grant record.

The API requires `NEAR_INTENTS_GRANT_ENCRYPTION_KEY`: a unique base64-encoded 32-byte key, configured only in the API service's secret manager. Generate one with `openssl rand -base64 32`. Back it up securely; losing or rotating it without re-encrypting stored grant tokens makes those tokens unusable. Never put this key in the web service, repository, browser bundle or chat.

## Important operational limits

- Grant token is never exposed to the frontend. A separate server-side execution client and explicit action authorization are still required before grants can be used.
- This branch does not add swap, transfer, withdrawal, shield, deposit, refund or payout execution.
- The frontend accepts only NEAR `nep413` and `nep366` signing standards. EVM and passkey owners are not enabled.
- The frontend requires the user to provide the complete policy JSON for agent creation; policy schema must be validated against the live supported Agent API network before provider access is enabled.
- The owner-linked agent registry uses existing organization-scoped idempotency records; a dedicated Agent/Grant relational schema and migration remain future hardening work.
- End-user KYC, residency and sanctions screening is not implemented. A global deployment flag is not a substitute for per-user eligibility decisions.
- Provider access remains disabled unless the operator gate and eligibility flags are deliberately enabled after independent review.
- A wallet signature authorizes only the displayed owner intent. It does not itself prove the resulting agent or grant is active; AXIS waits for NEAR status `SUCCESS`.

## Official references

- [NEAR Agent API Owner Signing](https://docs.agentsonintents.com/integration/agent-api/owner-signing)
- [NEAR Agent API Grants](https://docs.near-intents.org/integration/agent-api/grants)
- [NEAR Issue a Grant](https://docs.near-intents.org/integration/agent-api/quickstart/issue-a-grant)
- [NEAR Wallet Login / NEAR Connect](https://docs.near.org/web3-apps/tutorials/wallet-login)
