# Security Baseline

## Implemented in the current MVP

- Password hashes using bcrypt; no plaintext password storage.
- Short-lived JWT access tokens pinned to HS256 with organization and role claims.
- Protected payment routes; OWNER, ADMIN and FINANCE roles may create simulated payment records.
- Organization-scoped payment reads and writes using the signed token claim.
- Global API throttling (100 requests/minute) and login throttling (5/minute).
- Helmet API security headers and browser security headers (HSTS, frame denial, nosniff, referrer and permissions policies).
- Explicit configurable CORS allowlist and production fail-closed environment validation.
- DTO validation, property whitelisting and rejection of unknown request fields.
- Persistent idempotency records with request-payload hash comparison and 24-hour expiry.
- Simulated payment and audit-event creation committed in one PostgreSQL transaction.
- Versioned Prisma migration deployment validated against a PostgreSQL service in CI.
- Next.js server-side BFF keeps access tokens out of browser JavaScript and stores them in HttpOnly, Secure-in-production, SameSite=Strict cookies.
- Same-origin validation on browser payment writes.
- CodeQL analysis and weekly Dependabot updates.

## Operational bootstrap

Set `JWT_SECRET` to a cryptographically random value of at least 32 characters. Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in the deployment secret manager. Bootstrap password must be at least 16 characters. Never commit these values.

The initial owner is provisioned for the current demo organization. The MVP does not yet include safe self-service organization or user administration.

## Not implemented — production blockers

- MFA, refresh-token rotation, session revocation, password reset and account recovery.
- Organization creation, invitations, membership management and exhaustive tenant-isolation security testing.
- Payment approval workflows, maker-checker controls, policy limits and segregation of duties.
- Actual payment-provider integrations, webhook signature verification, settlement and reconciliation.
- Tamper-evident/hash-chained audit logs and restricted audit administration.
- Automated cleanup of expired idempotency records.
- Centralized secret rotation, WAF, advanced abuse detection and centralized security monitoring.
- Backup/restore drills, disaster recovery, incident response and tested migration rollback.
- Independent threat model, penetration test and full dependency vulnerability remediation.
- Jurisdiction-specific legal, licensing, AML/KYC, sanctions and privacy review.

## Safe-use rules

Use synthetic data only. Do not submit real customer data, payment credentials, card data, private keys or secrets. No endpoint in this application initiates or settles a real payment. All dashboard amounts and status labels are API-backed simulated records.

## Release gate

The application must not process real customer funds until the blockers above are implemented, tested and independently reviewed, provider and regulatory approvals are in place, and operational controls have been verified.
