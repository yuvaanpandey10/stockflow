# StockFlow deployment

StockFlow's current public preview uses Neon PostgreSQL for its database, Render for the Express API, and Cloudflare Pages for the React frontend.

## Current preview

- **Frontend:** [https://stockflow-web-a02.pages.dev/](https://stockflow-web-a02.pages.dev/)
- **API origin:** `https://stockflow-api-gxh1.onrender.com`
- **API readiness endpoint:** `https://stockflow-api-gxh1.onrender.com/api/health/ready`

The Cloudflare Pages Function at `apps/web/functions/api/[[path]].ts` proxies same-origin `/api/*` requests to the configured `API_ORIGIN`. Browser requests should use the Pages origin so the session cookie remains first-party.

These are the currently documented preview endpoints, not a guarantee of production availability or a production-readiness claim. Verify the live health endpoint and sign-in flow before relying on the preview.

## Production hosting decision

The provider combination below describes the existing **preview deployment**. It is not an approved production deployment plan.

- Cloudflare Pages serves the current `pages.dev` preview hostname.
- Render runs the API on its Free plan, in Singapore, as one instance. It deploys `main` only after GitHub checks pass; Render pull-request previews are disabled.
- Neon hosts the PostgreSQL project on its Free plan in AWS Singapore. The current default branch is named `production`, but that branch name does not mean the application has passed production readiness or that it is approved for live customer data.

No custom production domain, production hosting tier, production capacity target, or production operator/ownership plan has been approved in this repository. The Cloudflare Pages dashboard settings and custom-domain/DNS records were not independently audited for this review. Before production use, the maintainer must select the domain and DNS owner, verify HTTPS/TLS for that hostname, and set `CLIENT_URL` and the Pages `API_ORIGIN` to the exact approved origins. Do not invent or reuse DNS records from the preview.

The current Neon project allows public network connections and has no IP allowlist configured. This is the observed preview posture, not a recommended production database boundary. Restrict database access to the API and approved operator paths before production, using a network approach supported by the selected hosting plans.

The Render service's environment-variable **names** were checked without retrieving their values. The API service has `CLIENT_URL`, `DATABASE_URL`, `NODE_ENV`, `SENTRY_DSN`, and `SESSION_SECRET`. The staging service also has `SENTRY_ENVIRONMENT`. Keep all values in provider secret stores and never copy them into this document.

## Shop logo image hosting

Shop logo uploads use Cloudinary signed browser uploads. Configure these API environment variables on the API service:

- `CLOUDINARY_CLOUD_NAME` — the Cloudinary product environment cloud name.
- `CLOUDINARY_API_KEY` — the StockFlow API key created in Cloudinary.
- `CLOUDINARY_API_SECRET` — the matching API secret; store it only in the hosting provider's secret environment settings.

The API verifies the authenticated shop owner and generates a short-lived upload signature using the API secret. The browser sends the image and signature to Cloudinary; the API secret is never sent to the browser. Dynamic folder mode stores logos under `stockflow/shops/<shop-id>` using the `asset_folder` upload parameter. PNG, JPEG, and WebP files up to 5 MB are accepted. Add all three values to the Render API service environment settings, then redeploy the API. Do not commit credentials or add them to frontend `VITE_*` variables.

## Separate Sentry verification environment

The Sentry verification environment is a separate Render service, not the public-preview API:

- **Service:** `stockflow-sentry-staging-y2u0`
- **API origin:** [https://stockflow-sentry-staging-y2u0.onrender.com](https://stockflow-sentry-staging-y2u0.onrender.com)
- **Health check:** `/api/health/ready`
- **Purpose:** isolated staging verification of application-generated Sentry events and alert delivery.
- **Deployment:** automatic deploys are disabled; deploy manually when intentionally updating this staging environment.

Use this service only with an isolated staging database and synthetic test data. The staging service's environment-variable names were checked, but its database connection target was not independently verified during this hosting review; confirm isolation in the Render Dashboard before using it for further tests. It is not the public preview or a production service. Application-generated Sentry event capture and alert notification were verified here on 2026-12-25 (see [Operations](OPERATIONS.md)); production monitoring configuration and production-event validation remain outstanding.

## Existing Render API service

The current API service is documented as `stockflow-api` on Render:

- Region: Singapore
- Plan: Free
- Runtime: Node
- Build command: `pnpm install --frozen-lockfile && pnpm --filter @stockflow/api build`
- Start command: `pnpm --filter @stockflow/api start`
- Health check: `/api/health/ready`
- Automatic deployment: enabled for `main` after GitHub checks pass (`checksPass`); Render pull-request preview services are disabled.

Passing CI is the deployment trigger, not proof that the deployed application is healthy. After a deployment, verify the readiness endpoint and critical user flows below.

Required environment variables:

- `NODE_ENV=production`
- `CLIENT_URL=https://stockflow-web-a02.pages.dev` — this must be the exact frontend origin used by reviewers. If the Pages production domain or custom domain changes, update this value to match.
- `DATABASE_URL`: the existing StockFlow Neon `neondb` connection string, using the pooled hostname and the dedicated `stockflow_app` role.
- `SESSION_SECRET`: a unique random secret of at least 32 characters.

Do not create a replacement database or point the service at a different Neon project as part of routine deployment documentation work. Never commit database credentials or session secrets.

## Neon PostgreSQL preview database

The current Neon project is on the Free plan, in AWS Singapore, with PostgreSQL 18 and a default branch named `production`. Its configured history window is **6 hours** (`21,600` seconds). Neon documents this Free-plan history as instant-restore/PITR capability, capped at 1 GB of change history; it is not the same as a separately retained daily backup, and no restore drill has been completed. See [Neon's history-window documentation](https://neon.com/docs/postgres/backup-restore/history-window) and [plan limits](https://neon.com/docs/introduction/plans).

The six-hour history window improves short-term recovery options but does not satisfy the project's deferred backup/restore launch gate. A longer retention period, independent backup strategy, operator ownership, and successful isolated restore test still need an explicit decision. Do not change the Neon plan, history window, database, or connection settings as part of this documentation task.

The observed project setting currently allows public connections and has no IP allowlist. Treat that as a preview configuration. Before production, select and verify a restricted database ingress path that the chosen API host can actually use.

## Frontend rendering model

The web build prerenders the public landing, Features, About, Privacy, Terms, and Contact pages into static HTML under `apps/web/dist`. Cloudflare Pages serves those files directly; React hydrates them in the browser. The Pages Functions route manifest excludes only those public paths from the catch-all function.

Authentication pages, protected workspace pages, and unknown routes continue through the existing request-time SSR function. Authenticated page data is never embedded in the build-time HTML. The normal build command runs the prerender step after Vite has produced the client assets.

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
- Take and verify an independent pre-deployment backup before a production migration. Neon currently retains six hours of change history for instant restore on the Free plan, but this is not a tested backup/restore procedure; the independent backup strategy and restore drill remain deferred production-launch gates (see [Issue #102](https://github.com/yuvaanpandey10/stockflow/issues/102)).
- Do not describe StockFlow as production-ready until the production-hardening checklist and operational acceptance tests have been completed.
