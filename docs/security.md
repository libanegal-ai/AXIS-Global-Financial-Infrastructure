# Security Baseline

## Implemented in the current MVP

- Password hashes using bcrypt; no plaintext password storage.
- Short-lived JWT access tokens with organization and role claims.
- Protected payment routes; OWNER, ADMIN and FINANCE roles may create simulated payment records.
- Organization-scoped payment list and creation using the verified token claim.
- Global request throttling (100 requests per minute).
- Helmet security headers and explicit CORS allowlist.
- DTO validation, property whitelisting and rejection of unknown fields.
- Persistent idempotency records with request-payload hash comparison and a 24-hour expiry.
- Simulated payment and audit event are committed in a single PostgreSQL transaction.
- Versioned Prisma migration deployment instead of schema push at service startup.
- Production startup checks for database URL, JWT secret and bootstrap owner credentials.

## Operational bootstrap

Set `JWT_SECRET` to a cryptographically random value of at least 32 characters. Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` in the deployment secret manager. Bootstrap password must be at least 16 characters. Never commit these values.

The bootstrap owner is provisioned for the initial demo organization. The current MVP does not yet include a safe self-service user-management workflow.

## Not implemented — production blockers

- MFA, session revocation, refresh-token rotation, password reset and account recovery.
- Organization creation, invitations, membership management and full tenant-isolation security testing.
- Payment approval workflows, maker-checker controls, policy limits and segregation of duties.
- Actual payment-provider integrations, webhook signature verification and settlement reconciliation.
- Tamper-evident/hash-chained audit logs and restricted audit administration.
- Automated cleanup of expired idempotency records.
- Centralized secrets rotation, WAF, advanced abuse detection and security monitoring.
- Backup/restore drills, disaster recovery, incident response and tested migration rollback.
- Independent threat model, penetration test and dependency audit.
- Jurisdiction-specific legal, licensing, AML/KYC, sanctions and privacy review.

## Safe-use rules

Use synthetic data only. Do not submit real customer data, payment credentials, card data, private keys or secrets. No endpoint in this application initiates or settles a real payment. Dashboard figures remain illustrative until connected to verified API data.

## Release gate

The application must not be used to process real customer funds until the blockers above are implemented, tested and independently reviewed, provider and regulatory approvals are in place, and operational controls have been verified.
