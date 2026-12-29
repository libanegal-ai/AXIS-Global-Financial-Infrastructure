# Render Deployment Guide

## Blueprint

The repository includes `render.yaml` describing a PostgreSQL database and separate API and Next.js web services. The API uses a generated JWT secret and prompts for bootstrap-owner email and password. The API start command runs `prisma migrate deploy` before starting NestJS.

## Deploy

1. Connect the GitHub repository to Render and create a Blueprint deployment.
2. Review all resources and plan costs before confirming.
3. Supply a dedicated bootstrap-owner email and a strong password of at least 16 characters when prompted.
4. Wait for the API and web services to finish building.
5. Open the API `/health` route and confirm database readiness.
6. Confirm the actual public service hostnames. Set `WEB_ORIGIN` on the API and `NEXT_PUBLIC_API_URL` on the web service to the exact deployed URLs, then redeploy.
7. Open `/api/docs` on the API host and test login using the bootstrap owner.

## Environment variables

- `DATABASE_URL`: linked PostgreSQL connection string.
- `JWT_SECRET`: generated secret; keep private.
- `JWT_EXPIRES_IN`: short access-token lifetime (default 15m).
- `BOOTSTRAP_ADMIN_EMAIL`: initial owner email.
- `BOOTSTRAP_ADMIN_PASSWORD`: initial owner password (minimum 16 characters).
- `WEB_ORIGIN`: exact browser origin.
- `NEXT_PUBLIC_API_URL`: public API base URL.

Never put credentials in Git or browser-exposed variables.

## Free-tier caution

The current Render account may already have an active free PostgreSQL database. Render can restrict the account to one active free database, so a separate AXIS database may require freeing that quota or selecting a paid database plan. Do not attach AXIS to another project's database. Check current Render plan availability, expiry, suspension and pricing before provisioning.

## Verify

- API readiness: `https://YOUR-API-HOST/health`
- Swagger: `https://YOUR-API-HOST/api/docs`
- Login: `POST https://YOUR-API-HOST/api/v1/auth/login`
- Payments: `https://YOUR-API-HOST/api/v1/payments` (Bearer token required)

All payment records remain simulated and do not move funds.
