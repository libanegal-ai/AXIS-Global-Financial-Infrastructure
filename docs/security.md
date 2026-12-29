# Security Baseline

## Status

This is a prototype baseline, not a security certification or production approval.

## Implemented

- Request DTO validation, whitelist mode and rejection of unknown request fields.
- Explicit configurable CORS origins.
- Database-backed simulated payment records.
- Payment and audit-event creation in one database transaction.
- Database readiness endpoint.
- Environment-variable configuration; no production secrets belong in Git.

## Not implemented — production blockers

- Authentication, session security, MFA and authorization.
- Organization/tenant isolation and per-resource access checks.
- Payment approval policies, dual control and segregation of duties.
- Durable idempotency keys and replay protection.
- Tamper-evident audit chaining, restricted audit access and retention controls.
- Rate limiting, abuse detection and request-size limits.
- Encryption/key management beyond platform defaults.
- Security monitoring, alerting, incident response and vulnerability management.
- Independent penetration test and threat-model review.
- Verified database backups and restore drills.

## Safe-use rules

- Use synthetic data only.
- Do not submit real customer data, account credentials, card details, private keys or secrets.
- Do not connect a live payment provider to this demo.
- Treat all dashboard amounts and metrics as illustrative.
- Never describe a simulated payment as settled, transferred or processed through a financial network.

## Release gate

Production use requires implementation and independent verification of the blockers above, applicable legal/regulatory assessment, provider approval, operational runbooks, monitoring, backups and disaster recovery.
