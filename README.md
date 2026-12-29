# AXIS — Global Financial Intelligence & Payment Infrastructure

**Intelligence for Global Finance. Infrastructure for Trusted Payments.**

AXIS is a modular financial operations platform foundation for payment workflows, treasury visibility, risk review, reconciliation and auditability.

> **Status:** Security-hardened MVP foundation. The API now includes password-hash-based login, short-lived organization-scoped JWTs, organization-scoped payment queries, role checks, rate limiting, persistent idempotency keys, versioned PostgreSQL migrations and audit events. Payment records remain simulated: AXIS does not move money or connect to a bank, card network, wallet or payment provider.

## Product pillars

1. **Financial Intelligence** — operational insights and multi-currency reporting foundations.
2. **Payment Operations** — payment requests, lifecycle visibility and orchestration foundations.
3. **Treasury & Accounts** — organization and financial account data model.
4. **Risk & Compliance Support** — review queues and configurable risk signals (foundation).
5. **Trust & Audit** — traceable event records and security-first workflows.

## Technology

- Next.js 15, React 19, TypeScript
- NestJS 10 REST API and Swagger
- PostgreSQL and Prisma 6
- JWT authentication, bcrypt password hashing, role-based access control
- Helmet security headers and global API rate limiting
- Persistent idempotency and transactional audit event creation
- Versioned Prisma migrations and GitHub Actions CI
- Render Blueprint deployment configuration

## Repository layout

```text
apps/web/                 Next.js dashboard
apps/api/                 NestJS API
packages/database/prisma/ PostgreSQL schema and migrations
docs/                     Architecture, security, deployment
.github/workflows/        CI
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

Set unique local values for `JWT_SECRET` (at least 32 characters), `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` (at least 16 characters). Do not use these example values in a public deployment.

```bash
docker compose up -d
npm install
npm run db:validate
npm run db:generate
npm run db:deploy
npm run dev
```

- Web dashboard: http://localhost:3000
- API health/readiness: http://localhost:4000/health
- API docs: http://localhost:4000/api/docs
- Login: `POST /api/v1/auth/login`
- Simulated payments: `/api/v1/payments` (Bearer token required)

## Authentication and authorization

- Owner bootstrap uses `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` at API startup. Passwords are hashed with bcrypt.
- Login returns a short-lived JWT (15 minutes by default).
- Payment routes require a Bearer token.
- Payment creation requires OWNER, ADMIN or FINANCE role.
- Payment reads and writes are scoped to the organization in the signed token.
- Global API rate limit: 100 requests per minute per client identity.
- Payment creation requires an `Idempotency-Key` header. Replays with the same key and same request return the original response; reusing a key with a different request is rejected.
- Audit event and simulated payment are written in the same database transaction.

Example login:

```bash
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@example.com","password":"YOUR_BOOTSTRAP_PASSWORD"}'
```

Example simulated payment (replace TOKEN):

```bash
curl -X POST http://localhost:4000/api/v1/payments \
  -H "Authorization: Bearer TOKEN" \
  -H "Idempotency-Key: demo-payment-0001" \
  -H "Content-Type: application/json" \
  -d '{"counterparty":"Northstar Commerce","amount":125.50,"currency":"USD","reference":"DEMO-001"}'
```

The response is explicitly simulated and does not initiate a real transfer.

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

A Render Blueprint is provided in `render.yaml`. It provisions PostgreSQL and separate API and web services, with generated JWT secret and manually supplied bootstrap-owner credentials. Check current Render plan availability, database lifecycle and pricing before provisioning. Verify the actual service URLs and set `WEB_ORIGIN` and `NEXT_PUBLIC_API_URL` to those exact URLs after deployment.

See [Render deployment guide](docs/deployment-render.md).

## Production release gates

This repository is not certified or approved for production financial processing. Before real customer use, the following remain mandatory:

- Connect and validate the web UI with real API data; remove all illustrative metrics.
- Add secure user and organization administration, invitations, password reset and MFA.
- Add approval workflow, maker-checker separation, payment limits and policy enforcement.
- Integrate a regulated payment provider/bank with signed webhooks, settlement and reconciliation.
- Add durable tamper-evident audit controls, alerting, backup/restore drills and incident response.
- Complete threat modelling, independent penetration testing and dependency remediation.
- Complete legal, licensing, AML/KYC, sanctions and data-protection assessments for each operating jurisdiction.
- Validate service availability, secrets rotation, disaster recovery and database migration rollback procedures.

Do not send real funds, credentials or customer data through this MVP.

## Ownership

**Project:** AXIS — Global Financial Intelligence & Payment Infrastructure  
**Organization:** Axis Ledger Lab Ltd  
**Repository:** https://github.com/libanegal-ai/AXIS-Global-Financial-Infrastructure

---

**AXIS — Intelligence for Finance. Infrastructure for the Future.**
