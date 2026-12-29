# Render Deployment Guide

## Blueprint

The repository includes `render.yaml` describing:
- a PostgreSQL database named `axis-postgres`;
- an API web service named `axis-api`;
- a Next.js web service named `axis-web`.

The API build generates the Prisma client. Its start script runs `prisma db push` and then starts NestJS. This is a convenience for the current MVP only; replace it with reviewed, versioned Prisma migrations before production.

## Deploy

1. Sign in to Render and create a new Blueprint deployment from this GitHub repository.
2. Review the detected database and service resources and the selected plan before confirming.
3. Wait for the API and web services to finish building.
4. Open the API service's `/health` route. It should report `status: ok` and `database: connected`.
5. Confirm the web service can reach the API. If Render assigns different hostnames, update `NEXT_PUBLIC_API_URL` on the web service and `WEB_ORIGIN` on the API service, then redeploy.
6. Open `/api/docs` on the API host to inspect the Swagger API documentation.

## Environment

- `DATABASE_URL`: supplied from the Render PostgreSQL resource by the Blueprint.
- `WEB_ORIGIN`: exact browser origin of the web service.
- `NEXT_PUBLIC_API_URL`: public API base URL compiled into the Next.js app.
- `NODE_ENV`: set to `production`.

Never put credentials or private keys in public environment variables or Git commits.

## Free-tier caution

Render plan availability, free-instance behavior, database retention, suspension and pricing can change. Check the current Render dashboard and official plan terms before creating resources. A free service is not an availability or durability guarantee. Back up any data that matters.

## Verify

- API readiness: `https://YOUR-API-HOST/health`
- Swagger: `https://YOUR-API-HOST/api/docs`
- Payment list: `https://YOUR-API-HOST/api/v1/payments`

Only use synthetic test data. The payment endpoints are simulated and do not move funds.
