# StockFlow

**A multi-tenant inventory and sales management application for small retail businesses.**

StockFlow is a TypeScript full-stack portfolio project built as a modular monolith. It helps shop owners manage products, track stock movements, record sales, and review shop-level performance.

> **Project status:** StockFlow has an original preview deployment on Cloudflare Pages + Render + Neon, alongside a separate isolated portfolio demo on Render. Core workflows are implemented and covered by automated tests. It is **not production-ready**: production monitoring configuration and event validation remain outstanding; Neon currently retains six hours of change history on its Free plan, but no independent backup strategy or successful restore drill has been verified; and several planned product capabilities remain outstanding.

## Deployments and useful links

### Original StockFlow preview

This is the original application deployment documented in [Deployment](docs/DEPLOYMENT.md). The frontend is hosted on Cloudflare Pages, the API on Render, and PostgreSQL on Neon.

- **Web application:** [stockflow-web-a02.pages.dev](https://stockflow-web-a02.pages.dev/)
- **API:** [stockflow-api-gxh1.onrender.com](https://stockflow-api-gxh1.onrender.com)
- **API readiness:** [health/readiness endpoint](https://stockflow-api-gxh1.onrender.com/api/health/ready)

### Separate portfolio demo

The demo is isolated from the original preview and uses fictional demo data.

- **Demo web application:** [stockflow-demo-web.onrender.com](https://stockflow-demo-web.onrender.com/)
- **Demo API:** [stockflow-demo-api-h4ji.onrender.com](https://stockflow-demo-api-h4ji.onrender.com)
- **Demo API readiness:** [health/readiness endpoint](https://stockflow-demo-api-h4ji.onrender.com/api/health/ready)

Use only fictional data in the demo. Do not enter real customer, business, or sensitive information.

### Maintainer service dashboards

These Render dashboard links require maintainer access:

- [Original API — stockflow-api](https://dashboard.render.com/web/srv-dclnu87lot8c73fv20g0)
- [Demo API — stockflow-demo-api](https://dashboard.render.com/web/srv-dcn1abd9fdbs73cgvuhg)
- [Demo web — stockflow-demo-web](https://dashboard.render.com/web/srv-dcn1a5tckfvc73cer4cg)
- [Sentry staging — stockflow-sentry-staging-y2u0](https://dashboard.render.com/web/srv-dcmj0gui0phs738maqjg)

The Sentry staging service is for isolated monitoring verification, not a user-facing application or production service. The original Cloudflare Pages and Neon operator settings are described in [Deployment](docs/DEPLOYMENT.md).

## First release

**StockFlow v1.0.0** is the first portfolio/demo release. See the [v1.0.0 release notes](https://github.com/yuvaanpandey10/stockflow/releases/tag/v1.0.0) for the feature, bug-fix, and change history.

This release is for portfolio demonstration only, not production use. Do not enter real customer or business data. Production deployment, production monitoring validation, and a verified independent database backup/restore drill remain outstanding.

## Features

- **Authentication:** registration, login, logout, secure email-based password reset, and revocable server-side sessions using HttpOnly cookies.
- **Shop workspaces:** create a shop, select an active shop, and verify membership on protected API requests.
- **Product catalogue:** create and list products with shop-scoped SKU uniqueness and opening stock.
- **Inventory:** record stock adjustments with a reason and maintain a movement history.
- **Sales:** check out multi-item sales using server-side prices, transactional stock deduction, and sale-item snapshots; owners can cancel a sale with a compensating stock movement while preserving its history.
- **Dashboard:** shop-scoped product, low-stock, and sales metrics with recent sales and a seven-day trend.
- **Reports:** date-range sales summaries, daily totals, low-stock products, and CSV export.
- **Security and operations:** trusted-Origin checks on API mutations, CORS restrictions, security headers, authentication rate limits, request IDs, and structured request logging.

All tenant-owned reads and writes are scoped to the authenticated user's active shop. A client-supplied shop ID is only a selector; membership is verified by the API.

## Reviewer walkthrough

The portfolio demo uses a restricted, pre-seeded reviewer account. Public registration is disabled in demo mode. Obtain the reviewer login details from the maintainer through a private channel; credentials are intentionally not stored in this repository.

1. Open the [StockFlow demo](https://stockflow-demo-web.onrender.com/) and sign in with the separately supplied reviewer credentials.
2. Open **Products** and review the fictional product catalogue, SKUs, prices, and available stock.
3. Open **Inventory** and review the stock balances and movement history.
4. Complete a small test sale using a demo product, then verify the sale appears in **Recent Sales** with a completed status.
5. Return to **Inventory** and confirm that the available quantity reflects the sale.
6. Review the **Overview** dashboard and reports to see the resulting sales and stock metrics.

Use only fictional demo data. Do not enter real customer information, share reviewer credentials publicly, or reuse personal passwords. The demo runs on free-tier services and may sleep after inactivity; allow time for the first request to wake the service. See the [portfolio walkthrough](docs/PORTFOLIO-WALKTHROUGH.md) for the evidence checklist and screenshot guidance.

## Technology

- **Language:** TypeScript.
- **Web:** React 19, Vite, and Tailwind CSS.
- **Routing:** React Router.
- **API:** Node.js and Express 5.
- **Validation:** Zod.
- **Database:** PostgreSQL.
- **ORM and migrations:** Drizzle ORM and Drizzle Kit.
- **API tests:** Vitest and Supertest.
- **Workspace:** pnpm monorepo.
- **CI:** GitHub Actions.

The repository pins Node.js 26 and pnpm 12.30.1. See [Architecture](docs/ARCHITECTURE.md), [Database design](docs/DATABASE.md), and [Product requirements](docs/PRD.md) for design details and constraints.

## Repository layout

```text
apps/
  api/                 Express API, business modules, Drizzle schema/migrations
  web/                 React application
docs/                  Product, architecture, database, and roadmap documents
.github/workflows/     CI workflows
```

## Local development

### Prerequisites

- Node.js **26.15.1** (see `.node-version`)
- pnpm **12.30.1** or later
- PostgreSQL running locally, with an empty database named `stockflow`

### Configure the environment

From the repository root, copy the example file and update the database URL if your local PostgreSQL credentials differ:

```powershell
Copy-Item .env.example .env
```

The API runtime loads this root-level `.env` file. The Drizzle migration CLI uses a separate `apps/api/.env` file, so create that too before running database commands:

```powershell
Copy-Item .env.example apps/api/.env
```

Keep `DATABASE_URL` in both files pointed at the same local `stockflow` database. The API runtime does not load `apps/api/.env`; the migration CLI does not load the root `.env`.

- `NODE_ENV`: runtime environment; defaults to `development`.
- `PORT`: API port; defaults to `4000`.
- `CLIENT_URL`: exact trusted web origin; defaults to `http://localhost:5173`.
- `DATABASE_URL`: PostgreSQL connection URL; the example points to a local `stockflow` database.
- `SESSION_SECRET`: secret used to HMAC session-token verifiers; provide at least 32 characters and replace the example value locally.\n- `RESEND_API_KEY` and `AUTH_EMAIL_FROM`: configure a verified Resend sender to test password reset locally; both are required for non-demo production.

Never commit `.env` or use the example session secret outside local development. Production must provide a strong secret and HTTPS.

### Install and migrate

```powershell
pnpm install --frozen-lockfile
pnpm --filter @stockflow/api db:migrate
```

The migration command applies the committed Drizzle migrations to the database specified by `DATABASE_URL`. Do not use `db:push` for shared or production databases.

### Run the applications

Start the API in one PowerShell terminal:

```powershell
pnpm --filter @stockflow/api dev
```

Start the web application in a second terminal:

```powershell
pnpm --filter @stockflow/web dev
```

The web app runs at [http://localhost:5173](http://localhost:5173) and proxies API requests to [http://localhost:4000](http://localhost:4000). The API liveness endpoint is [http://localhost:4000/api/health](http://localhost:4000/api/health); database readiness is checked at [http://localhost:4000/api/health/ready](http://localhost:4000/api/health/ready) and returns HTTP 503 when PostgreSQL is unavailable.

### Verify changes

```powershell
pnpm format:check
pnpm --filter @stockflow/api test
pnpm --filter @stockflow/api build
pnpm --filter @stockflow/web build
```

GitHub Actions runs the formatting check, API test suite, API TypeScript build, and web TypeScript/production build on pull requests and pushes to `main`.

## Engineering principles

- Enforce tenant authorization on the server for every tenant-scoped operation.
- Enforce shop roles on privileged actions: owners, admins, and managers can create products and adjust stock; staff can record sales and view products and movement history.
- Keep money in integer minor units; do not use floating-point arithmetic for prices.
- Make checkout and inventory writes transactional.
- Preserve stock movement history and completed-sale price snapshots.
- Validate untrusted input at API boundaries.
- Keep secrets out of source control and logs.
- Add tests for security boundaries and business invariants alongside implementation.

## Current limitations

- The original preview uses Cloudflare Pages for the web frontend and a Free Render API that may sleep after inactivity; the separate Render demo also runs on free-tier services and may have cold starts. Neither deployment is a production service.
- Browser-level Playwright coverage exercises owner registration, shop onboarding, product creation, stock receipt, and sale checkout in Chromium, Firefox, and WebKit. Automated axe scans, keyboard-focus assertions, and responsive viewport checks run in CI. Maintainer-reported keyboard-only, mobile/tablet, and manual screen-reader testing is complete (2026-12-24); the manual checklist still lacks screen-reader/browser/OS versions and per-workflow results. Sentry application-event capture and alert routing were verified in isolated staging on 2026-12-25; production monitoring configuration and production-event validation remain part of release hardening.
- The API does not yet expose member invitations/management, password reset, or email verification. Product category management and safe zero-stock product archiving are implemented. See [the API scope and omissions](docs/API.md).
- No open-source license has been selected; all rights are reserved.

## Documentation

- [Product requirements](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE.md)
- [HTTP API reference](docs/API.md)
- [Development roadmap](docs/DEVELOPMENT-ROADMAP.md)
- [Production hardening checklist](docs/PRODUCTION-HARDENING.md)
- [Production hosting and deployment plan](docs/PRODUCTION-HOSTING-PLAN.md)
- [Operations runbook: backups, restore, deployment, and rollback](docs/OPERATIONS.md)
- [Demo data maintenance and safe reseed](docs/DEMO-DATA-MAINTENANCE.md)
- [Architecture decision records](docs/adr/)

## License

No license has been selected yet. All rights are reserved unless and until a license is added.
