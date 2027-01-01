# StockFlow

**Inventory, sales, and business operations in one multi-tenant workspace.**

StockFlow is a full-stack business management application for retail teams. It brings product catalogue management, inventory control, checkout, sales history, reporting, shop settings, and team access into a single responsive workspace.

The codebase is an actively developed product. Core workflows and automated coverage are in place, while production launch controls are still being completed. This repository describes the application as it exists today; planned capabilities and operational gaps are called out explicitly rather than presented as shipped functionality.

## Product capabilities

- **Identity and access:** Firebase email/password authentication, email verification, password recovery, server-validated HTTP-only sessions, and account lifecycle controls.
- **Multi-tenant workspaces:** create and select shops, enforce membership on API requests, and manage owner/staff access.
- **Products and categories:** manage catalogue details, SKU, price, cost, reorder levels, category assignment, and safe archiving.
- **Inventory:** record opening balances, receipts, adjustments, and stock-outs with an append-only movement history and stock reconciliation.
- **Sales and checkout:** build multi-item sales, calculate totals on the server, deduct stock transactionally, preserve sale snapshots, and cancel eligible sales with compensating movements.
- **Dashboard and reports:** shop-local sales summaries, inventory valuation, low-stock indicators, recent activity, date-range reports, and CSV export.
- **Business settings:** manage shop identity, contact and address details, currency, timezone, tax settings, invoice defaults, and logo assets.
- **Team management:** invite staff, resend or revoke invitations, change roles, and suspend membership.
- **Application quality:** responsive layouts, loading/empty/error states, automated API and browser tests, accessibility checks, and CI quality gates.

All tenant-owned operations are authorized by the API. A client-provided organization ID selects a workspace; it never grants access by itself.

## Technology

| Area                 | Implementation                                                         |
| -------------------- | ---------------------------------------------------------------------- |
| Web                  | React 19, TypeScript, Vite, Tailwind CSS, React Router, hybrid SSG/SSR |
| API                  | Node.js, Express 5, TypeScript, Zod                                    |
| Authentication       | Firebase Authentication + Firebase Admin verification                  |
| Application sessions | PostgreSQL-backed HTTP-only session cookies                            |
| Database             | PostgreSQL, Drizzle ORM and committed SQL migrations                   |
| Shared contracts     | Workspace package with Zod schemas and inferred types                  |
| Testing              | Vitest, Supertest, Playwright                                          |
| Tooling              | pnpm workspaces, ESLint, Prettier, GitHub Actions                      |
| Monitoring           | Structured API logs and optional privacy-minimized Sentry reporting    |
| File assets          | Cloudflare R2-compatible signed uploads and public asset URLs          |

## Repository layout

```text
apps/
  api/                 Express API, business modules, database schema/migrations
  web/                 React application, prerendered public pages, and Pages Functions
packages/
  contracts/           Shared API schemas and types
docs/                  Product, architecture, API, operations, and release guidance
e2e/                   Playwright browser workflows
.github/workflows/     CI and security automation
```

## Local development

### Prerequisites

- Node.js 26.15.1 (see `.node-version`)
- pnpm 12.30.1 or later
- PostgreSQL
- A Firebase project for end-to-end authentication flows

### Configure environment

Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

The API runtime reads the repository-root `.env`. The Drizzle CLI reads `apps/api/.env`; create it when running migrations:

```powershell
Copy-Item .env.example apps/api/.env
```

Point both `DATABASE_URL` values at the same local database. Set the Firebase web configuration and, for API verification, the Firebase Admin service-account JSON as described in [Firebase Authentication](docs/FIREBASE_AUTH.md). Keep all secrets out of source control.

### Install and migrate

```powershell
pnpm install --frozen-lockfile
pnpm --filter @stockflow/api db:migrate
```

Use reviewed Drizzle migrations for shared environments. Do not use `db:push` against shared or production databases.

### Start locally

In separate terminals:

```powershell
pnpm --filter @stockflow/api dev
pnpm --filter @stockflow/web dev
```

The web app runs at http://localhost:5173 and the API at http://localhost:4000. API liveness is available at `/api/health`; database readiness is available at `/api/health/ready`.

### Quality checks

```powershell
pnpm format:check
pnpm lint
pnpm --filter @stockflow/api test
pnpm --filter @stockflow/api build
pnpm --filter @stockflow/web build
```

Playwright browser suites are in `e2e/`; use the repository's documented Playwright setup and CI workflows when changing critical user journeys.

## Engineering and security principles

- Enforce tenant membership and role authorization on the server for every tenant-scoped operation.
- Treat Firebase as the credential provider and the API session as the application authorization boundary.
- Store money as integer minor units and avoid floating-point arithmetic for financial values.
- Keep checkout and inventory writes transactional and preserve ledger history.
- Validate all untrusted input at API boundaries.
- Keep secrets server-side and out of logs, source control, and client bundles.
- Add tests for authorization boundaries, concurrency, rollback, and business invariants.
- Deploy schema changes through reviewed, forward-compatible migrations.

## Production readiness

StockFlow is under active development and is not yet approved for production workloads. Passing CI and having core features implemented do not establish operational readiness.

Outstanding release gates include independent database backups and a successful restore drill, production monitoring and alert validation, production provider/domain/network configuration, review of security and dependency findings, documented manual accessibility evidence, and load/performance validation against agreed targets. Track the current evidence and owners in [Production hardening](docs/PRODUCTION-HARDENING.md) and [Operations](docs/OPERATIONS.md).

Do not use this repository's current preview deployment for business-critical data. Do not treat a healthy preview endpoint as a production service guarantee.

## Documentation

- [Product requirements and implementation status](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE.md)
- [HTTP API reference](docs/API.md)
- [Firebase Authentication](docs/FIREBASE_AUTH.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Operations runbook](docs/OPERATIONS.md)
- [Production hardening](docs/PRODUCTION-HARDENING.md)
- [Hosting decisions](docs/PRODUCTION-HOSTING-PLAN.md)
- [Development roadmap](docs/DEVELOPMENT-ROADMAP.md)
- [Accessibility manual test plan](docs/ACCESSIBILITY-MANUAL-TEST-PLAN.md)
- [Architecture decision records](docs/adr/)

## License

No license has been selected. All rights are reserved unless and until a license is added.
