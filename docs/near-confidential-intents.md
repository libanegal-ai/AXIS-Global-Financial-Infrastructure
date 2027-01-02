# AXIS × NEAR Intents — Confidential Intents

## Scope
This branch targets the BNB Chain Privacy Hackathon partner track NEAR Intents — Confidential Intents. AXIS adds governance around agent-initiated financial intents: identity, policy limits, recipient allowlisting, distinct human approvals, confidential quote preview, and independent settlement verification.

## Availability gate
NEAR's published restricted-jurisdiction policy lists **Somalia (SO)** among jurisdictions restricted from the 1Click Swap API and NEAR Intents services. AXIS therefore rejects SO locally before sending any provider request. Do not use a VPN, proxy, false address, or another person's account to bypass provider restrictions.

For this environment, the integration remains in local policy/demo mode. No live quote, deposit, swap, shield, or settlement is claimed. Live operation requires NEAR to confirm eligibility for the actual operator and users, partner onboarding, and a separate security review.

## Implemented in this branch
- Jurisdiction gate using NEAR's published restricted-jurisdiction list.
- Per-intent and daily spend checks.
- Recipient allowlist.
- Distinct approval count; an agent cannot approve its own intent.
- 1Click confidential quote preview payload: dry=true, recipientType=CONFIDENTIAL_INTENTS, confidentiality=basic.
- Jest tests for compliant flow, restricted region, self-approval, allowlist, spend limits and confidential preview.

## 1Click API contract
The documented endpoint is POST https://1click.chaindefuser.com/v0/quote. A confidential balance flow uses recipientType=CONFIDENTIAL_INTENTS and confidentiality=basic. A preview must use dry=true; this is not execution or settlement proof. AXIS does not submit a live request from a restricted jurisdiction and does not store partner keys in source control.

## Security invariants
- Agent credentials can request intents but cannot approve, sign or execute them.
- Approvals must be distinct from the initiating agent.
- Every intent is evaluated against current policy.
- Unknown or restricted jurisdiction fails closed.
- Preview and execution are separate states.
- Never label a quote, pending deposit or API acknowledgement as settled.
- Record settlement only after independent on-chain evidence.
- Never expose partner keys, grant tokens or wallet signing material to the browser.

## Status
| Capability | Status |
|---|---|
| Policy engine | Implemented in this branch |
| Restricted-jurisdiction gate | Implemented; Somalia blocked |
| Confidential quote preview payload | Implemented; dry-run only |
| NEAR partner API credentials | Not configured |
| Live NEAR quote / swap | Not enabled |
| On-chain settlement verifier | Not implemented |
| Independent security review | Pending |

## References
- https://docs.near-intents.org/integration/distribution-channels/1click-api/about-1click-api
- https://docs.near-intents.org/security-compliance/restricted-jurisdictions
- https://docs.near-intents.org/integration/distribution-channels/1click-api/reusable-deposit-addresses
