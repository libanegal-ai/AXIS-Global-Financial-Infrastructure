# AXIS × NEAR Agent API — owner-signing foundation

**Status:** owner agent_create intent preparation, signature submission and status polling routes have been added behind the existing fail-closed provider gate. This is not a live-funds integration or partner-approval claim.

## Owner signing routes

All routes require an AXIS bearer session and the OWNER or ADMIN role.

| AXIS route | Purpose |
|---|---|
| POST /api/v1/near-intents/agent/owner/intents | Generate an agent_create intent for a NEAR account owner |
| POST /api/v1/near-intents/agent/owner/intents/{correlationId}/submit | Submit wallet-returned signed_data |
| GET /api/v1/near-intents/agent/owner/intents/{correlationId}/status?wait_ms=0 | Poll provider status |

The generation request requires an Idempotency-Key header. AXIS stores the generated correlation and owner actor in the existing organization-scoped idempotency table. Submit and status calls verify both organization and actor ownership before contacting NEAR. The partner API key remains server-side.

The browser must display the complete NEAR preview to the owner and sign the exact intent.payload returned by NEAR. AXIS does not reconstruct or modify the payload. Only the wallet signature returned to the backend is submitted.

## Deliberate limitations

- This initial owner-signing slice supports NEAR account owners only; passkey and EVM owner flows are not enabled here.
- It prepares and submits agent_create only. It does not yet issue or revoke grants.
- Grant tokens, agent action credentials and private keys are not created or stored by this slice.
- Provider access remains blocked unless the operator gate and deployment eligibility flag are explicitly enabled.
- This feature does not implement individual end-user KYC/residency screening. Do not set the global eligibility flag as a substitute for per-user screening.
- No swap execution, transfer, withdrawal, deposit, shield or refund route is added.
- No live settlement, production readiness, provider approval or independent audit is claimed.

## Required next steps

1. Add server-side per-user eligibility records and a documented manual compliance review workflow; default every user to blocked.
2. Add secure secret-manager integration for grant token custody, then owner-signed grant issue/revoke flows.
3. Read back the created agent and its installed policy after the provider reports success.
4. Add end-to-end tests with approved provider credentials in a controlled environment.
5. Implement action lifecycle, idempotent execution, refund handling and independent destination-chain verification.

## Official NEAR references

- https://docs.near-intents.org/integration/agent-api/owner-signing
- https://docs.near-intents.org/integration/agent-api/quickstart/create-an-agent
- https://docs.near-intents.org/integration/agent-api/concepts
- https://docs.near-intents.org/integration/agent-api/authentication