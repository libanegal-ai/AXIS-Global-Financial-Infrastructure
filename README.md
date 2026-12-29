# AXIS — Global Financial Intelligence & Payment Infrastructure

**Intelligence for Global Finance. Infrastructure for Trusted Payments.**

AXIS is a modular fintech platform foundation for financial intelligence, payment workflow management, treasury visibility, risk review, reconciliation and auditability.

> **Implementation status:** Early MVP. The dashboard and NestJS API are scaffolded. Simulated payment records are now persisted through Prisma/PostgreSQL with a corresponding audit event. This is not a live payment rail: no real money moves and no bank, card, wallet or payment-provider integration is enabled.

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
- Docker Compose for local PostgreSQL
- GitHub Actions CI
- Render Blueprint deployment configuration

## Repository layout

```text
apps/web/                 Next.js dashboard
apps/api/                 NestJS API
packages/database/prisma/ PostgreSQL data model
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
docker compose up -d
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

- Web dashboard: http://localhost:3000
- API health/readiness: http://localhost:4000/health
- API docs: http://localhost:4000/api/docs
- Simulated payments: http://localhost:4000/api/v1/payments

The API creates a demo organization on startup. Payment creation writes a simulated payment and an audit event to PostgreSQL. The demo organization is fixed for this MVP and must not be treated as tenant isolation or production authentication.

## Create a simulated payment

```bash
curl -X POST http://localhost:4000/api/v1/payments \
  -H "Content-Type: application/json" \
  -d '{"counterparty":"Northstar Commerce","amount":125.50,"currency":"USD","reference":"DEMO-001"}'
```

The record is explicitly simulated and does not initiate a real transfer.

## Commands

```bash
npm run dev
npm run db:generate
npm run db:migrate
npm run build
npm run test
```

## Deployment

A Render Blueprint is provided in `render.yaml`. It describes a PostgreSQL database and separate API and web services. Review current Render plan availability, database lifecycle/retention and pricing before creating resources. The configured service hostnames assume the Render service names in the blueprint; verify the actual service URLs after deployment.

See [Render deployment guide](docs/deployment-render.md).

## Security and responsible use

AXIS is not a bank, licensed payment institution, exchange or custodian. It does not currently provide regulated financial services. Before production use, implement and independently test authentication, authorization and tenant isolation; robust idempotency; immutable/tamper-evident audit controls; risk policy enforcement; payment-provider integration; reconciliation; rate limiting; monitoring; backup/restore; incident response; and applicable legal/regulatory review.

The demo API must not receive real customer funds, payment credentials, card data or secrets.

See [Security baseline](docs/security.md) and [Architecture](docs/architecture.md).

## Ownership

**Project:** AXIS — Global Financial Intelligence & Payment Infrastructure  
**Organization:** Axis Ledger Lab Ltd  
**Repository:** https://github.com/libanegal-ai/AXIS-Global-Financial-Infrastructure

---

**AXIS — Intelligence for Finance. Infrastructure for the Future.**
