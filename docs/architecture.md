# AXIS Architecture

## Current MVP boundary

AXIS is an early financial operations prototype. The web application is a Next.js dashboard. The API is a NestJS service. PostgreSQL is accessed through Prisma. The current payment route creates a **simulated record**, not a bank instruction or transfer.

## Logical components

- **Web:** responsive dashboard shell in `apps/web`.
- **API:** validation, health/readiness and payment demo routes in `apps/api`.
- **Data:** PostgreSQL schema in `packages/database/prisma/schema.prisma`.
- **Audit:** payment creation writes an audit event in the same Prisma transaction.
- **Delivery:** GitHub Actions validation and Render Blueprint configuration.

## Current data flow

1. A client submits a payment request to `POST /api/v1/payments`.
2. NestJS validates the payload and enforces an uppercase three-character currency code.
3. PaymentsService writes a simulated payment and audit event in one database transaction.
4. `GET /api/v1/payments` returns the latest 100 records for the seeded demo organization.
5. `GET /health` checks database connectivity.

## Deliberate limitations

- The API uses a single seeded demo organization; it is not multi-tenant isolation.
- There is no user authentication, authorization or approval workflow.
- Payment status is not connected to a payment provider.
- No bank, card, wallet, FX, custody or blockchain integrations are active.
- Risk level is a placeholder and does not represent a validated risk model.
- The dashboard currently contains illustrative sample metrics and is not yet driven by API data.

## Target production architecture

Before production, add an identity provider and role-based access control; organization-scoped authorization; a policy/approval service; provider adapters behind a payment orchestration layer; an idempotency store; an outbox/event processing pattern; independently verifiable audit controls; reconciliation jobs; observability; and backup/restore automation. Keep provider credentials in a managed secret store and isolate them from browser code.
