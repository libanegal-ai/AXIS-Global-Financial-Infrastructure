# AXIS × NEAR Intents — API conformance

**Status:** backend adapter and dry-quote routes implemented in the AXIS branch; live provider access remains disabled by default. This is not a claim of live settlement or partner approval.

## Two distinct NEAR products

AXIS exposes separate adapters for the 1Click Swap API and Agent API. They are not interchangeable:

- **1Click Swap API** uses `https://1click.chaindefuser.com`, `GET /v0/tokens`, and `POST /v0/quote`. The quote adapter forces `dry: true`, uses the server-side `NEAR_INTENTS_1CLICK_JWT`, and fixes the requested recipient type to `CONFIDENTIAL_INTENTS` with `confidentiality: basic`.
- **Agent API** uses `https://api.agentsonintents.com`, `GET /v1/network`, `GET /v1/tokens`, and `POST /v1/agents/{agent_id}/swap`. The swap adapter forces `dry: true` and `confidential: true`, and sends the partner key only from the backend.

## AXIS API routes

All routes require an AXIS authenticated session and OWNER, ADMIN or FINANCE role:

| AXIS route | NEAR operation | Behaviour |
|---|---|---|
| `GET /api/v1/near-intents/1click/tokens` | 1Click `GET /v0/tokens` | Provider metadata |
| `POST /api/v1/near-intents/1click/quote` | 1Click `POST /v0/quote` | Dry quote only |
| `GET /api/v1/near-intents/agent/network` | Agent API `GET /v1/network` | Network and dependency status |
| `GET /api/v1/near-intents/agent/tokens` | Agent API `GET /v1/tokens` | Supported agent assets |
| `POST /api/v1/near-intents/agent/{agentId}/swap/quote` | Agent API `POST /v1/agents/{agent_id}/swap` | Dry confidential swap quote only |

Amounts are strings in the token's smallest unit (atomic units), not JavaScript floating-point amounts. Asset identifiers must be taken from the relevant NEAR token endpoint; never invent token IDs.

## Mandatory access gate

Every provider call is blocked unless all of these are true:

1. `NEAR_INTENTS_PROVIDER_ENABLED=true`.
2. `NEAR_INTENTS_USER_ELIGIBILITY_VERIFIED=true` is set by the operator only after a documented eligibility review; it must never be set from a browser-supplied country field.
3. `NEAR_INTENTS_OPERATOR_JURISDICTION` is a valid, non-restricted ISO-3166-1 alpha-2 code.

If the operator jurisdiction is missing, the gate defaults to `GB` for the AXIS UK-incorporated operator configuration. This is a configuration assumption based on the company's stated UK incorporation, not proof of legal eligibility or NEAR approval. Before enabling provider access, verify the exact contracting entity, incorporation and operating facts, ownership/control, applicable sanctions status, and complete NEAR Developer Portal onboarding.\n\n**Operator and end-user eligibility are separate.** NEAR's terms prohibit use by Restricted Persons and by end-users located, organised, incorporated or ordinarily resident in Restricted Jurisdictions. A UK-incorporated developer does not make every end-user eligible. The product must screen and block restricted end-users using reliable server-side compliance evidence; never trust a country value supplied by the browser. Per-user and asset-level restrictions may also apply. Do not use VPNs, proxies, false location data, alternate accounts or intermediary wallets to bypass restrictions. Re-check NEAR's live policy and obtain written provider confirmation before enabling access.

The feature flags are intentionally not enabled in source control. Secrets are never sent to the browser. The current adapter has a deployment-level operator gate; per-end-user KYC/residency screening is a separate required release control and is not yet implemented in this branch.

## What is deliberately not implemented

- No non-dry quote, deposit, swap execution, withdrawal, shield, or transfer route.
- Backend `agent_create` intent generation, authenticated owner-signature submission, and status polling routes are implemented in a separate guarded controller. The frontend wallet-signing UI and end-to-end activation/read-back are not yet implemented.
- No grant issuance, grant-token storage, or grant-authenticated execution.
- No deposit/refund state machine, webhook handling, reconciliation, or independent chain verifier.
- No claim of partner approval, live eligibility, production readiness, or completed security audit.

These are separate release gates. A dry quote is not a fill, deposit, execution, or settlement proof.

## Required next implementation stages

1. Complete the frontend owner-wallet signing flow, display NEAR's full preview, submit the exact wallet-produced signature, and verify the agent reaches `ACTIVE` with its policy read back.
2. Create a grant: generate a cryptographically random `ngt_` token, send only its SHA-256 commitment for owner signing, store the token in a secret manager, and revoke it on owner request.
3. Add policy read-back and freeze/revoke controls.
4. Add execution only after provider eligibility, legal review, security review and owner authorization; require idempotency keys.
5. Track every `correlation_id` through final status and independently verify settlement on the destination chain.
6. Add end-to-end tests on an explicitly approved test environment.

## Official references

- https://docs.near-intents.org/integration/distribution-channels/1click-api/about-1click-api
- https://docs.near-intents.org/integration/agent-api/concepts
- https://docs.near-intents.org/integration/agent-api/executions
- https://docs.near-intents.org/integration/agent-api/owner-signing
- https://docs.near-intents.org/integration/agent-api/authentication
- https://docs.near-intents.org/security-compliance/restricted-jurisdictions
