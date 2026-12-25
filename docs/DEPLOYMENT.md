# StockFlow deployment

StockFlow's current public preview uses Neon PostgreSQL for its database, Render for the Express API, and Cloudflare Pages for the React frontend.

## Current preview

- **Frontend:** [https://stockflow-web-a02.pages.dev/](https://stockflow-web-a02.pages.dev/)
- **API origin:** `https://stockflow-api-gxh1.onrender.com`
- **API readiness endpoint:** `https://stockflow-api-gxh1.onrender.com/api/health/ready`

The Cloudflare Pages Function at `apps/web/functions/api/[[path]].ts` proxies same-origin `/api/*` requests to the configured `API_ORIGIN`. Browser requests should use the Pages origin so the session cookie remains first-party.

These are the currently documented preview endpoints, not a guarantee of production availability or a production-readiness claim. Verify the live health endpoint and sign-in flow before relying on the preview.

## Separate Sentry verification environment

The Sentry verification environment is a separate Render service, not the public-preview API:

- **Service:** `stockflow-sentry-staging-y2u0`
- **API origin:** [https://stockflow-sentry-staging-y2u0.onrender.com](https://stockflow-sentry-staging-y2u0.onrender.com)
- **Health check:** `/api/health/ready`
- **Automatic deployment:** enabled for `main` after GitHub checks pass (`checksPass`); Render pull-request preview services are disabled.

GitHub CI passing is the deployment trigger, not proof that the deployed application is healthy. After a deployment, verify the readiness endpoint and critical user flows below.
- **Purpose:** isolated staging verification of application-generated Sentry events and alert delivery.
- **Deployment:** automatic deploys are disabled; deploy manually when intentionally updating this staging environment.

Keep this service connected only to its isolated staging database and use synthetic test data. It is not the public preview or a production service. Application-generated Sentry event capture and alert notification were verified here on 2026-12-25 (see [Operations](OPERATIONS.md)); production monitoring configuration and production-event validation remain outstanding.

## Existing Render API service

The current API service is documented as `stockflow-api` on Render:

- Region: Singapore
- Plan: Free
- Runtime: Node
- Build command: `pnpm install --frozen-lockfile && pnpm --filter @stockflow/api build`
- Start command: `pnpm --filter @stockflow/api start`
- Health check: `/api/health/ready`

Required environment variables:

- `NODE_ENV=production`
- `CLIENT_URL=https://stockflow-web-a02.pages.dev` — this must be the exact frontend origin used by reviewers. If the Pages production domain or custom domain changes, update this value to match.
- `DATABASE_URL`: the existing StockFlow Neon `neondb` connection string, using the pooled hostname and the dedicated `stockflow_app` role.
- `SESSION_SECRET`: a unique random secret of at least 32 characters.

Do not create a replacement database or point the service at a different Neon project as part of routine deployment documentation work. Never commit database credentials or session secrets.

## Existing Cloudflare Pages frontend

The current frontend preview is documented at `stockflow-web-a02.pages.dev`. Its Pages project is connected to this GitHub repository. The repository root is the project root:

- Build command: `pnpm install --frozen-lockfile && pnpm --filter @stockflow/web build`
- Build output directory: `apps/web/dist`
- Functions directory: `apps/web/functions`

Required Pages environment variables:

- `NODE_VERSION=26.15.1` (matches `.node-version`)
- `PNPM_VERSION=12.30.1`
- `API_ORIGIN=https://stockflow-api-gxh1.onrender.com`

The Pages Function rejects missing, invalid, or non-HTTPS API origins. It forwards same-origin `/api/*` requests to Render.

## Deployment verification

Before treating a deployment as usable, verify:

1. The Render readiness endpoint returns HTTP 200.
2. The Pages preview loads over HTTPS.
3. Registration and login work using a new test account and fictional data.
4. The session persists across page navigation and authenticated API requests.
5. Logout invalidates the session.
6. Product creation, stock receipt, and sale checkout work end to end.
7. Render logs and the browser console show no unexpected errors.

Use a non-production preview and fictional test data for verification. Do not paste credentials into logs, commit them, or use real customer data.

## Release safety

- Configure secrets in the hosting providers' secret stores, not in GitHub source control or build artifacts.
- Use separate credentials and databases for preview/staging and production.
- Apply committed migrations with `pnpm --filter @stockflow/api db:migrate`; do not use `db:push` against shared or production databases.
- Take and verify a pre-deployment backup before a production migration. The current backup/PITR configuration and restore drill are explicitly deferred and remain a production-launch gate.
- Do not describe StockFlow as production-ready until the production-hardening checklist and operational acceptance tests have been completed.
