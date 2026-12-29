# Render Deployment Guide

## Blueprint

The repository includes `render.yaml` for a dedicated PostgreSQL database and separate API and Next.js web services. The API generates its JWT secret and requests bootstrap-owner credentials. The API start command runs versioned Prisma migrations before starting NestJS. The web service uses `AXIS_API_URL` server-side; the JWT never needs to be exposed in a public browser variable.

## Deploy

1. Connect this GitHub repository to Render and create a Blueprint deployment.
2. Review resources and plan costs before confirming.
3. Supply a dedicated owner email and a strong password of at least 16 characters.
4. Wait for API and web services to deploy.
5. Open the API `/health` route and confirm database readiness.
6. Set the API's `WEB_ORIGIN` to the exact web-service origin.
7. Set the web service's `AXIS_API_URL` to the exact API-service origin.
8. Redeploy both services after environment changes.
9. Open `/login`, sign in with the bootstrap owner, create a simulated payment, and verify it appears in the dashboard.

## Runtime

The Render services pin Node.js 22.22.3 to meet the current Nest CLI and runtime requirements.

## Environment variables

API:
- `DATABASE_URL`: linked PostgreSQL connection string.
- `JWT_SECRET`: generated secret; keep private.
- `JWT_EXPIRES_IN`: short access-token lifetime (default 15m).
- `BOOTSTRAP_ADMIN_EMAIL`: initial owner email.
- `BOOTSTRAP_ADMIN_PASSWORD`: initial owner password (minimum 16 characters).
- `WEB_ORIGIN`: exact web-service origin.

Web:
- `AXIS_API_URL`: API origin, server-side only. Do not prefix with `NEXT_PUBLIC_`.

## Free-tier caution

The current Render account may already have an active free PostgreSQL database. Render can restrict an account to one active free database, so a separate AXIS database may require freeing that quota or selecting a paid plan. Do not attach AXIS to another project's database. Check current Render pricing, expiry, suspension and database retention before provisioning.

## Verify

- API readiness: `https://YOUR-API-HOST/health`
- API docs: `https://YOUR-API-HOST/api/docs`
- Web login: `https://YOUR-WEB-HOST/login`
- Dashboard: `https://YOUR-WEB-HOST/`

All payment records remain simulated and do not move funds.
