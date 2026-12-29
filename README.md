# AXIS — Global Financial Intelligence & Payment Infrastructure

**Intelligence for Global Finance. Infrastructure for Trusted Payments.**

AXIS is a modular fintech operations platform foundation for financial intelligence, payment workflow management, risk review, treasury visibility, reconciliation and auditability.

> **Current implementation status:** Early MVP foundation. A Next.js dashboard and NestJS demo API have been scaffolded. The payment endpoint is an in-memory simulator only. No real money moves, and no live banking or payment-provider integration is enabled.

## Product pillars

1. **Financial Intelligence** — operational insights and multi-currency reporting.
2. **Payment Operations** — payment requests, lifecycle visibility and orchestration foundations.
3. **Treasury & Accounts** — organization and financial account data model.
4. **Risk & Compliance Support** — review queues and configurable risk signals (foundation).
5. **Trust & Audit** — traceable events and security-first workflows (schema foundation).

## Technology

- Next.js 15, React 19, TypeScript
- NestJS 10 REST API and Swagger
- PostgreSQL 16 and Prisma 6 schema
- Docker Compose for local PostgreSQL
- GitHub Actions CI
- Render Blueprint for deployment preparation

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

Requirements: Node.js 20+, npm, and Docker (for local PostgreSQL).

```bash
git clone https://github.com/libanegal-ai/AXIS-Global-Financial-Infrastructure.git
cd AXIS-Global-Financial-Infrastructure
cp .env.example .env
docker compose up -d
npm install
npm run dev
```

- Web dashboard: http://localhost:3000
- API health: http://localhost:4000/health
- API docs: http://localhost:4000/api/docs
- Demo payments: http://localhost:4000/api/v1/payments

The current demo API stores payment records in memory; data resets when the API restarts. The Prisma schema is a starting data model and is not yet wired into the API controllers.

## Demo payment request

```bash
curl -X POST http://localhost:4000/api/v1/payments \
  -H "Content-Type: application/json" \
  -d '{"counterparty":"Northstar Commerce","amount":125.50,"currency":"USD","reference":"DEMO-001"}'
```

The response is marked as simulated. It does not initiate a real payment.

## Environment and commands

Copy `.env.example` to `.env`. Set `DATABASE_URL` for local PostgreSQL and configure deployment values in Render. Never commit secrets.

```bash
npm run dev
npm run build
npm run test
```

## Deployment

A starting Render Blueprint is provided in `render.yaml`. Review services, database plan, environment variables and current Render pricing/limits before deploying. After first deployment, replace the example API URL in the web service configuration with the actual API service URL.

See [Render deployment guide](docs/deployment-render.md).

## Security and responsible use

AXIS is not a bank, licensed payment institution, exchange or custodian. It does not currently provide regulated financial services. Production use requires authentication, tenant-level authorization, durable idempotent payment processing, persistent audit trails, provider integration and certification, reconciliation, rate limiting, security testing and applicable legal/regulatory review.

See [Security baseline](docs/security.md) and [Architecture](docs/architecture.md).

## Ownership

**Project:** AXIS — Global Financial Intelligence & Payment Infrastructure  
**Organization:** Axis Ledger Lab Ltd  
**Repository:** [libanegal-ai/AXIS-Global-Financial-Infrastructure](https://github.com/libanegal-ai/AXIS-Global-Financial-Infrastructure)

---

**AXIS — Intelligence for Finance. Infrastructure for the Future.**
