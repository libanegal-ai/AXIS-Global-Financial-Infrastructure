# AXIS — Global Financial Intelligence & Payment Infrastructure

**Intelligence for Global Finance. Infrastructure for Trusted Payments.**

AXIS is a modular financial operations platform foundation for payment workflows, treasury visibility, risk review, reconciliation and auditability.

> **Status:** Authenticated MVP foundation. The web app now has a login screen, server-side HttpOnly session cookies, a protected dashboard backed by the API, and a simulated-payment form. The API includes bcrypt-backed login, organization-scoped JWTs, role checks, rate limiting, persistent idempotency and PostgreSQL migrations. All payments remain simulated; no money moves.


## Privacy Hackathon track: NEAR Intents — Confidential Intents

AXIS is extending its governed payment workflow with NEAR's two distinct integration surfaces: the 1Click Swap API and the Agent API. The branch now includes an authenticated NestJS adapter for supported-token discovery, dry-only 1Click quotes, Agent API network/token discovery, and dry-only confidential agent swap quotes, alongside policy evaluation, recipient allowlisting, spend limits and approval checks.

**Important:** NEAR's published restricted-jurisdiction policy currently lists Somalia. AXIS fails closed for that jurisdiction and does not send provider requests. This branch therefore demonstrates the governance and quote-preview layer only; it does not claim live NEAR execution, confidential settlement, or on-chain verification. See [NEAR API conformance and release gates](docs/near-confidential-intents.md). Review the [AXIS security architecture and threat model](docs/AXIS-SECURITY-AND-THREAT-MODEL.md) for trust boundaries, threats, release gates, and unimplemented controls.


## NEAR Intents API adapter\n\nThe authenticated backend exposes the following dry/metadata routes: `GET /api/v1/near-intents/1click/tokens`, `POST /api/v1/near-intents/1click/quote` (forces `dry: true`), `GET /api/v1/near-intents/agent/network`, `GET /api/v1/near-intents/agent/tokens`, and `POST /api/v1/near-intents/agent/:agentId/swap/quote` (forces `dry: true` and `confidential: true`). Configure credentials only in the API server environment. Provider access fails closed by default; see `.env.example` and the conformance document.\n\n## Technology

- Next.js 15, React 19, TypeScript
- NestJS 10 REST API and Swagger
- PostgreSQL and Prisma 6 with versioned migrations
- JWT authentication, bcrypt password hashing, role-based access control
- HttpOnly, Secure-in-production, SameSite=Strict web session cookie
- Same-origin Next.js backend-for-frontend routes; JWT is not exposed to browser JavaScript
- Helmet, browser security headers, request throttling and explicit CORS
- Persistent idempotency and transactional audit events
- GitHub Actions CI, PostgreSQL migration test, CodeQL and Dependabot
- Render Blueprint deployment configuration

## Repository layout

```text
apps/web/                 Next.js dashboard, login and server-side API proxy
apps/api/                 NestJS API
packages/database/prisma/ PostgreSQL schema and migrations
docs/                     Architecture, security, deployment
.github/workflows/        CI and CodeQL
docker-compose.yml
render.yaml
```

## Run locally

Requirements: Node.js 20+, npm and Docker.

```bash
git clone https://github.com/libanegal-ai/AXIS-Global-Financial-Infrastructure.git
cd AXIS-Global-Financial-Infrastructure
cp .env.example .env
```

Set unique local values for `JWT_SECRET` (at least 32 characters), `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` (at least 16 characters) in the root `.env`. Copy `apps/web/.env.example` to `apps/web/.env.local` so Next.js can reach the API. Do not use example values in a public deployment.

```bash
docker compose up -d
npm install
npm run db:validate
npm run db:generate
npm run db:deploy
npm run dev
```

- Web dashboard: http://localhost:3000
- Login: http://localhost:3000/login
- API health/readiness: http://localhost:4000/health
- API docs: http://localhost:4000/api/docs

## Authentication and access control

- Bootstrap owner is provisioned from `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`; password is hashed with bcrypt.
- Login issues a short-lived JWT (15 minutes by default).
- The browser receives only an HttpOnly, SameSite=Strict session cookie; API tokens remain server-side.
- The dashboard and Next.js backend-for-frontend proxy require a valid session.
- Payment API reads and writes are scoped to the organization claim in the signed token.
- OWNER, ADMIN and FINANCE roles can create simulated payment records. VIEWER is read-only.
- API global rate limit: 100 requests/minute; login endpoint: 5 requests/minute.
- Payment creation requires an `Idempotency-Key`; a retry with the same key and same payload returns the original result.
- Payment and audit event are written in one database transaction.

## Simulated payment workflow

Sign in at `/login`, then use the authenticated dashboard to create a simulated payment record. The server-side route forwards the request to NestJS with the session token and idempotency key. The UI displays API-backed records; it does not invent settlement or volume metrics.

The API payment routes are also available to authorized API clients:

- `GET /api/v1/payments`
- `POST /api/v1/payments` with Bearer token and `Idempotency-Key` header

All operations are simulation-only and do not initiate or settle a transfer.

## Commands

```bash
npm run dev
npm run db:validate
npm run db:generate
npm run db:deploy
npm run build
npm run lint
npm run test
```

## Deployment

The Render Blueprint uses `AXIS_API_URL` as a private server-side environment variable for the web service. Configure the exact public web origin in the API's `WEB_ORIGIN`. Review current Render plan availability, database lifecycle and pricing before provisioning.

See [Render deployment guide](docs/deployment-render.md).

## Production release gates

This is not a licensed payment institution or production money-movement service. Before real customer funds or sensitive customer data are permitted, AXIS still requires:

- Independent security review, threat modelling and penetration testing.
- MFA, password reset, refresh-token rotation, session revocation and user administration.
- Full organization onboarding, membership management and tenant-isolation testing.
- Maker-checker approvals, policy limits, risk decisioning and segregation of duties.
- Regulated bank/payment-provider integration, signed webhooks, settlement and reconciliation.
- Tamper-evident audit controls, monitoring, backup/restore drills and incident response.
- Dependency vulnerability remediation, dependency lockfile and tested deployment/rollback process.
- Legal, licensing, AML/KYC, sanctions and data-protection assessments in every operating jurisdiction.

Do not process real payments through this MVP.

## Ownership

**Project:** AXIS — Global Financial Intelligence & Payment Infrastructure  
**Organization:** Axis Ledger Lab Ltd  
**Repository:** https://github.com/libanegal-ai/AXIS-Global-Financial-Infrastructure

---

**AXIS — Intelligence for Finance. Infrastructure for the Future.**


## Current implementation status

The current NEAR integration branch includes:
- Governed confidential-intent policy evaluation with transaction and daily limits, recipient allowlists, distinct human approvals and self-approval rejection.
- Backend-only NEAR Agent API owner intent preparation, authenticated signature submission and status polling for NEAR account owners.
- Dry-only 1Click and Agent API quote/metadata adapters. Provider access remains disabled by default.
- Organization-scoped sandbox payment approval, simulated settlement and reproducible SHA-256 evidence checks.

The sandbox verifier validates AXIS application records only. It is not blockchain settlement proof, bank confirmation or evidence of real funds movement. The NEAR owner-signing backend is not yet connected to a frontend wallet signer; grant issue/revoke, per-user compliance screening, live execution, refunds and independent destination-chain verification remain release gates.

See [NEAR owner-signing foundation](docs/near-owner-signing.md), [sandbox payment lifecycle](docs/sandbox-payment-lifecycle.md), [NEAR API conformance](docs/near-confidential-intents.md), and [security architecture](docs/AXIS-SECURITY-AND-THREAT-MODEL.md).


## NEAR owner signing and grant control

The `/confidential-intents` workspace now includes an owner console using the maintained `@hot-labs/near-connect` wallet connector. It prepares `agent_create`, `grant_issue` and `grant_revoke` intents, shows the provider preview, asks the matching NEAR wallet to sign the exact payload, submits the wallet-produced signature through an authenticated same-origin API proxy, and polls the provider status.

Grant tokens are generated server-side, SHA-256 committed for the owner intent, encrypted at rest with AES-256-GCM, and never returned to the browser. Configure `NEAR_INTENTS_GRANT_ENCRYPTION_KEY` only in the API service secret manager (base64-encoded 32-byte key). Generate with `openssl rand -base64 32`. Losing this key makes stored grant tokens unrecoverable.

This is an owner-signing and grant-control foundation only. Provider access is disabled by default. End-user eligibility screening, grant-backed live action execution, independent chain settlement verification, deposit/refund lifecycle and external security review remain release gates. No live transaction or production readiness is claimed.
