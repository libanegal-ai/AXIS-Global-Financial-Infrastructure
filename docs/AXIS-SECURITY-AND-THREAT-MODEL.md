# AXIS Security Architecture & Threat Model

**Status:** engineering design and policy-layer implementation; not an independent audit.
**Integration profile:** NEAR Intents Confidential Intents via 1Click API.
**Last reviewed:** 2027-01-02.

## Security objective

AXIS separates an agent's ability to propose a financial action from the authority to approve, sign, execute, and verify it.

> Agents may propose. Policy evaluates. Independent humans authorize. Wallet owners sign. Networks settle. Independent evidence verifies.

A policy decision is not a transaction, a quote is not a fill, and a provider status is not independent on-chain proof.

## Trust boundaries

1. **Agent boundary** — untrusted input. Agent credentials must not grant wallet signing, approval, secret retrieval, or direct provider execution.
2. **Policy boundary** — deterministic validation of jurisdiction, amount, daily budget, recipient allowlist, asset pair, and approval threshold. Invalid or missing policy data must fail closed.
3. **Human authorization boundary** — approvals must be attributable to distinct authorized identities. The initiating actor cannot approve its own intent.
4. **Wallet boundary** — signing authority remains with the wallet owner or an explicitly delegated wallet policy. It is not part of the current preview-only implementation.
5. **Provider boundary** — NEAR 1Click is an external service. Provider eligibility, API terms, rate limits, data handling, and feature access remain external dependencies.
6. **Settlement boundary** — settlement must be independently verified against the destination chain; a UI response or provider message alone is insufficient.
7. **Audit boundary** — append-only, access-controlled evidence should record policy version, actor identities, approvals, quote identifiers, transaction identifiers, and verification outcomes without storing secrets.

## Required invariants

- No signing or provider submission from the policy evaluator.
- No provider request when jurisdiction eligibility is unknown or restricted.
- Missing, malformed, stale, or invalid policy configuration fails closed.
- Amounts must be finite and positive; daily spend must be finite and non-negative.
- Per-intent and cumulative daily limits are enforced before authorization.
- Recipient must exactly match an approved allowlist entry.
- Approval threshold must be a positive integer.
- Only distinct OWNER/APPROVER identities count; initiator self-approval is rejected.
- Quote preview must have distinct assets, refund destination, and a valid future deadline.
- Idempotency, replay protection, concurrency-safe daily reservations, and wallet-owner signing must be enforced by the execution service before any production transaction path is enabled.
- Never report settlement as successful until chain-specific evidence has been checked.

## Threat model

| Threat | Required control | Current implementation status |
|---|---|---|
| Prompt injection / malicious agent | Treat agent payload as untrusted; no signing permissions | Architectural requirement; no agent execution path enabled here |
| Spend-limit bypass | Validate per-intent and daily limits; atomic reservations in execution layer | Pure policy checks implemented; atomic reservation not implemented in this module |
| Self-approval / duplicate approvals | Distinct identity checks and role allowlist | Implemented in policy evaluator |
| Recipient substitution | Exact recipient allowlist check | Implemented in policy evaluator |
| Invalid policy / zero approvals | Strict fail-closed configuration validation | Implemented in policy evaluator |
| Restricted jurisdiction | Current provider eligibility gate; block before provider calls | Country-code gate implemented; operational list must be refreshed from official source |
| Replay / duplicate payment | Idempotency key and durable unique constraint | Not implemented in this policy-only slice |
| Compromised wallet/session | Wallet isolation, MFA, owner confirmation, key custody controls | Not implemented in this policy-only slice |
| False settlement status | Verify destination-chain transaction, recipient, asset, amount, finality | Not implemented; no live settlement claim |
| Provider outage / quote expiry | Timeouts, quote expiry checks, retry budget, refund state machine | Preview validates deadline; provider lifecycle not implemented |
| Data leakage | Minimize PII, redact secrets, retention controls, access logging | Design requirement; production controls require review |

## NEAR Confidential Intents integration notes

- The 1Click API is a routing and settlement service; its documentation describes quote, deposit, execution tracking, and refund flows.
- Confidential Intents reduces public visibility through NEAR's private-shard execution environment. It must not be marketed as anonymity or privacy against every party.
- Confidential swaps may require developer approval, eligibility, KYB, or other conditions. Do not assume that API availability or a dry quote establishes eligibility.
- NEAR's current restricted-jurisdiction policy lists Somalia. AXIS must not route requests from restricted users or locations and must not use VPNs, proxies, alternate accounts, or intermediary wallets to bypass restrictions.
- The jurisdiction list is external policy data and can change. Refresh it from the official source before every release and before enabling provider traffic.

## Release gates before any live transaction

1. Confirm legal and provider eligibility for the developer and each intended user jurisdiction.
2. Obtain the required NEAR developer registration, API credentials, and written feature access.
3. Implement authentication, role-based authorization, MFA, and wallet-owner signing.
4. Implement durable idempotency and concurrency-safe spend reservations.
5. Implement quote/deposit/status/refund state machines with bounded retries and reconciliation.
6. Verify settlement independently on each supported destination chain, including transaction success, recipient, asset, amount, and finality.
7. Add secret scanning, dependency scanning, SAST, SBOM, and pinned/reviewed CI actions.
8. Complete independent security review and publish findings plus remediation evidence.
9. Run end-to-end tests on an eligible supported environment using small amounts only after all gates pass.
10. Keep live execution disabled until all gates are signed off.

## Current implementation boundary

This branch currently contains a deterministic policy evaluator, unit tests, and a dry-only quote preview builder. It does **not** submit a quote, create a deposit, sign a transaction, execute a swap, or verify settlement. No live integration, independent audit, or production readiness is claimed.

## Official references

- [NEAR restricted jurisdictions](https://docs.near-intents.org/security-compliance/restricted-jurisdictions)
- [1Click Swap API](https://docs.near-intents.org/integration/distribution-channels/1click-api/about-1click-api)
- [1Click API terms](https://docs.agentsonintents.com/security-compliance/terms-of-service)
- [Confidential Intents architecture](https://www.near.org/blog/how-confidential-intents-works)
