# AXIS sandbox payment lifecycle and evidence verification

**Scope:** application-level simulation only. These endpoints never contact a bank, blockchain, NEAR provider, wallet or payment rail.

## Routes

All routes require an authenticated AXIS session and organization membership.

- POST /api/v1/payments/:id/approve — OWNER or ADMIN approves a pending or under-review sandbox payment.
- POST /api/v1/payments/:id/simulate-settlement — OWNER or ADMIN advances an approved sandbox payment to SIMULATED_SETTLED.
- GET /api/v1/payments/:id/verification — any authenticated organization member can verify the persisted sandbox evidence.

## Controls

- Every operation scopes its payment lookup and state transition to the authenticated organization.
- Approval and settlement use conditional database updateMany transitions so only the expected source state can advance.
- Both approval and settlement append an audit event.
- Settlement evidence is a deterministic SHA-256 digest over a versioned canonical payload containing payment identity, organization, reference, counterparty, amount, currency, creation time and simulated=true.
- Verification recomputes the digest from the persisted payment and compares it with the settlement audit event.
- A mismatch, missing audit event, wrong status or non-simulated payment is not verified.

## Important limitation

A successful result means only that the AXIS sandbox record matches its own persisted evidence and audit metadata. It is **not** independent blockchain verification, bank confirmation, provider settlement, proof of funds, or a real payment. The response explicitly labels the mode SIMULATED and says no blockchain settlement is claimed.

Before any real-money integration, add provider-specific transaction identifiers, destination-chain RPC/indexer verification, recipient/asset/amount checks, finality rules, independent evidence retention, refund handling and external security review.
