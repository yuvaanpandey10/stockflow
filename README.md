# StockFlow

**A multi-tenant inventory and sales management application for small retail businesses.**

StockFlow is a TypeScript full-stack portfolio project built as a modular monolith. It helps shop owners manage products, track stock movements, record sales, and review shop-level performance.

> **Project status:** StockFlow is deployed as a public preview at [stockflow-web-a02.pages.dev](https://stockflow-web-a02.pages.dev/), with its API hosted on Render and PostgreSQL on Neon. Core workflows are implemented and covered by automated tests. It is **not yet production-ready**: staging application-event capture and alert delivery have been verified, but production monitoring configuration and production-event validation remain outstanding; Neon currently retains six hours of change history for instant restore on its Free plan, but no independent backup strategy or successful restore drill has been verified; and several planned product capabilities remain outstanding.

## Features

- **Authentication:** registration, login, logout, and revocable server-side sessions using HttpOnly cookies.
- **Shop workspaces:** create a shop, select an active shop, and verify membership on protected API requests.
- **Product catalogue:** create and list products with shop-scoped SKU uniqueness and opening stock.
- **Inventory:** record stock adjustments with a reason and maintain a movement history.
- **Sales:** check out multi-item sales using server-side prices, transactional stock deduction, and sale-item snapshots; owners can cancel a sale with a compensating stock movement while preserving its history.
- **Dashboard:** shop-scoped product, low-stock, and sales metrics with recent sales and a seven-day trend.
- **Reports:** date-range sales summaries, daily totals, low-stock products, and CSV export.
- **Security and operations:** trusted-Origin checks on API mutations, CORS restrictions, security headers, authentication rate limits, request IDs, and structured request logging.

All tenant-owned reads and writes are scoped to the authenticated user's active shop. A client-supplied shop ID is only a selector; membership is verified by the API.

## Reviewer walkthrough

The public preview does not currently provide shared demo credentials or a pre-seeded reviewer account. A reviewer can create a personal test account and shop using fictional data:

1. Open the [StockFlow preview](https://stockflow-web-a02.pages.dev/) and register an account.
2. Create a shop workspace. Use fictional shop details and select the currency and timezone.
3. Create a category, then add a product with a SKU, selling price, and opening stock.
4. Open the inventory workflow and record a stock receipt or adjustment with a reason.
5. Create a sale containing the product and verify that the available stock decreases.
6. Review the dashboard, sales history, and reports to see the recorded activity.
7. If desired, sign in as the shop owner and cancel a test sale to observe the compensating stock movement and preserved sale history.

Use only fictional test data. Do not enter real customer information or reuse personal passwords. The preview may be subject to free-tier service sleep and availability limits; the first API request can be delayed while the service wakes.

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
- `SESSION_SECRET`: secret used to HMAC session-token verifiers; provide at least 32 characters and replace the example value locally.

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

- The application is a public preview, not a production service. Render's free service may sleep after inactivity; the first API request can be delayed while it wakes.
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
- [Operations runbook: backups, restore, deployment, and rollback](docs/OPERATIONS.md)
- Demo data maintenance and safe reseed procedure (this section)
- [Architecture decision records](docs/adr/)


## Demo data maintenance

The hosted portfolio demo uses fictional Northstar Supply Demo data in an isolated database named `stockflow_demo`. Never copy production records, real customer information, or personal credentials into this environment.

### Safe additive reseed

The API seed script is intentionally additive and idempotent for its predefined records. It creates missing demo categories, products, opening-stock movements, and two predefined sales. It does not overwrite existing products, replenish stock on products that already exist, or delete user-created demo activity. Its predefined sales use stable idempotency keys, so rerunning the script does not duplicate those sales. A rerun is therefore **not a reset** and does not return inventory to its original quantities.

Only an authorized operator should run the seed against the isolated demo database:

1. Confirm the target is the dedicated demo database, not production, staging shared with another workload, or a developer database. Independently verify both the database name and hostname.
2. Load the following values from the approved secret manager into the protected job environment. Never put values in source control, command-line arguments, screenshots, shell history, or logs:
   - `DATABASE_URL`: connection URL for the isolated demo database.
   - `DEMO_SEED_DATABASE_HOST`: expected database hostname; must exactly match the hostname in `DATABASE_URL`.
   - `DEMO_SEED_DATABASE_NAME=stockflow_demo`.
   - `DEMO_SEED_CONFIRMATION=SEED_ONLY_IN_ISOLATED_STOCKFLOW_DEMO`.
   - `DEMO_ACCOUNT_EMAIL` and `DEMO_ACCOUNT_PASSWORD`: the fictional reviewer account; the password must be 16–128 characters.
   - Optional display settings: `DEMO_ACCOUNT_FIRST_NAME`, `DEMO_ACCOUNT_LAST_NAME`, `DEMO_ORGANIZATION_NAME`, and `DEMO_ORGANIZATION_SLUG`.
3. Run from the repository root in the approved, protected maintenance environment with `NODE_ENV=production`:
   ```sh
   pnpm --filter @stockflow/api seed:demo
   ```
4. The script checks the confirmation phrase, exact database name, expected hostname, and production runtime mode before connecting. It runs the committed API migrations before its additive seed transaction. Review migration changes separately before running this command; do not use it as a substitute for a reviewed release migration.
5. Confirm the seed reports success, then verify the demo account can sign in and the dashboard, products, inventory, and sales pages load. Reconcile each product's current stock against its stock-movement history and confirm sales totals against the sales report.

If any target check fails, stop. Do not weaken or bypass the guard. Do not paste a database URL or secret into an issue or chat to troubleshoot it.

### Reset policy

There is deliberately **no destructive demo reset command or SQL recipe** in this repository. Do not use `TRUNCATE`, broad `DELETE`, database recreation, `db:push`, or a restore over the current demo database to reset portfolio data. These actions could erase reviewer activity and evidence. Preserve the existing fictional demo records. If a clean demo is ever required, first obtain explicit maintainer approval and design a separately isolated replacement database with a reviewed, recoverable migration/cutover plan; do not repurpose the current demo database.

### Verified demo snapshot (2026-12-26)

A read-only reconciliation of the isolated demo database and browser walkthrough confirmed:

- 3 categories and 4 active products.
- Current stock: Citrus Green Tea 100g — 17; Everyday Notebook A5 — 37; Northstar House Coffee 500g — 22; Stoneware Mug 350ml — 15.
- Every product's current stock equals the net total of its stock movements; all four products are above their reorder levels.
- 5 completed sales total USD 73.41, matching the dashboard sales report.
- A reviewer checkout for one Everyday Notebook A5 at USD 5.49 appears in Recent Sales and reduced its stock from 38 to 37.

This is a point-in-time verification record, not a promise that future demo activity will preserve these counts or balances. No production data was used, and the verification did not modify or delete database records.

## License

No license has been selected yet. All rights are reserved unless and until a license is added.
