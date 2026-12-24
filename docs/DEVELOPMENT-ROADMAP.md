# StockFlow — Development Roadmap

- **Status:** Core application and automated production-hardening work implemented; external production operations remain pending
- **Last updated:** 2026-12-24

The roadmap is ordered by dependency and risk, not by visual appeal. A phase is complete only when its acceptance criteria are met and the relevant tests pass.

## Phase 0 — Product and engineering plan

**Deliverables:** PRD, architecture, database design, roadmap, initial ADRs, repository conventions.

- [ ] Review and accept the MVP scope.
- [ ] Confirm owner/staff permissions.
- [ ] Review data model and transaction boundaries.
- [ ] Create GitHub repository and project board.
- [ ] Add issue labels and templates.

**Exit criteria:** product boundaries and critical business invariants are documented; no feature implementation begins with unresolved core data-integrity decisions.

## Phase 1 — Monorepo and developer experience

- [ ] Initialize pnpm workspace and root scripts.
- [ ] Create `apps/web`, `apps/api`, and `packages/contracts` packages.
- [ ] Configure TypeScript strict mode and shared compiler options.
- [x] Set up React, Vite, Tailwind CSS, and React Router.
- [ ] Set up Express API with `/api/v1/health` and centralized error handling.
- [ ] Configure Drizzle and local PostgreSQL development environment.
- [ ] Add ESLint, Prettier, Vitest, and Playwright.
- [ ] Add `.env.example`, environment validation, and secret-safe `.gitignore`.
- [ ] Add GitHub Actions for install, lint, format check, type-check, tests, and build.

**Exit criteria:** clean checkout can be installed and started using documented commands; web and API health checks work; CI passes.

## Phase 2 — Identity, shops, and authorization

- [ ] Implement user registration and login.
- [ ] Add secure server-side sessions and sign-out.
- [ ] Create shop and owner membership transaction.
- [ ] Add active-shop selection and membership checks.
- [ ] Implement owner/staff permission policies.
- [ ] Add security headers, CORS, rate limits, and CSRF protection.
- [ ] Add cross-tenant access tests.

**Exit criteria:** two isolated demo shops can be used in integration tests; a user cannot access another shop's records by changing request parameters.

## Phase 3 — Product catalogue

- [x] Implement shop-scoped category API and product category assignment.
- [x] Implement product create/read/update.
- [x] Implement product archive (preserve historical sales and stock-movement references).
- [x] Enforce per-shop SKU uniqueness.
- [x] Add server-side pagination, search, and sorting.
- [x] Build product list, detail, and form UI.
- [x] Add empty/loading/error states and accessibility checks.

**Exit criteria:** owner can manage products; API and UI tests cover validation and tenant isolation.

## Phase 4 — Inventory ledger

- [x] Implement opening balance, receipt, adjustment, and stock-out movements.
- [x] Keep balance and movement insert in one transaction.
- [x] Add non-negative stock safeguards.
- [x] Build stock overview, low-stock state, and movement history.
- [x] Add reconciliation test for balance versus ledger.

**Exit criteria:** every balance change has a corresponding movement; unauthorized and invalid changes are rejected.

## Phase 5 — Orders and sales

- [x] Implement order and order-item schemas.
- [x] Implement atomic sale creation with row locks.
- [x] Add idempotency support.
- [x] Snapshot product name, SKU, unit price, and currency on sales and order items.
- [x] Implement owner-only cancellation with compensating stock-reversal movements; preserve the original sale and exclude cancelled sales from revenue reports.
- [x] Build cart/checkout-like sale form and order detail/history UI.
- [x] Add concurrency and rollback integration tests.

**Exit criteria:** simultaneous sale attempts cannot oversell; retries do not duplicate an order; failed operations leave no partial writes.

## Phase 6 — Dashboard and reports

- [x] Implement shop-scoped dashboard queries.
- [x] Add sales summaries and low-stock summaries.
- [x] Build charts with accessible alternatives, including a screen-reader data table for the seven-day trend.
- [x] Add date range filters and CSV export.
- [ ] Review and optimize measured slow queries.

**Exit criteria:** figures reconcile with orders and inventory; dashboard is useful at demo dataset size.

## Phase 7 — Production hardening

- [x] Complete unit, integration, API, and E2E coverage for critical flows.
- [x] Add browser E2E smoke coverage for owner onboarding, product creation, stock receipt, and sale checkout.
- [x] Review authorization and tenant-boundary tests.
- [x] Run dependency review, CodeQL, and repository secret scanning in CI (Gitleaks).
- [x] Add structured logs and request IDs.
- [x] Integrate privacy-minimized Sentry server error reporting; readiness endpoint and database-failure tests already exist.
- [x] Enforce production startup requirements for a non-development session secret, `DATABASE_URL`, and an HTTPS `CLIENT_URL`.
- [ ] Configure Sentry alert rules/access controls and validate a production-like event (requires Sentry project and notification-channel access).
- [x] Document backup/restore and deployment procedures.
- [x] Add automated axe accessibility scans, keyboard-focus assertions, responsive viewport checks, and critical-flow E2E coverage in Chromium, Firefox, and WebKit.
- [ ] Complete manual keyboard, screen-reader (NVDA/VoiceOver), and physical-device checks using the [manual accessibility release checklist](ACCESSIBILITY-MANUAL-TEST-PLAN.md); record actual results.

**Exit criteria:** all required CI checks pass; no known critical/high-severity security issue remains unresolved; deployment and restore procedures are tested.

## Phase 8 — Public portfolio release

- [ ] Configure production hosting, secrets, PostgreSQL, HTTPS/DNS, and deploy web/API/database.
- [ ] Seed realistic but fictional demo data.
- [ ] Create a reviewer demo path without exposing production credentials.
- [ ] Add screenshots and a short walkthrough video.
- [ ] Complete README setup, architecture, ER diagram, API docs, and known limitations.
- [ ] Ask at least one target user to test the workflow where feasible; record actual feedback.
- [ ] Tag the first release and publish release notes.

**Exit criteria:** a reviewer can explore the live demo, understand the system, inspect the source, and reproduce local setup.

## GitHub issue backlog for the first milestones

Create these as individual issues after the GitHub repository exists:

| Suggested issue                         | Labels                 | Acceptance summary                                |
| --------------------------------------- | ---------------------- | ------------------------------------------------- |
| Define product scope and MVP decisions  | `docs`, `product`      | PRD reviewed; non-goals and role policy clear     |
| Add architecture decision records       | `docs`, `architecture` | Key choices and trade-offs documented             |
| Create pnpm monorepo skeleton           | `setup`, `chore`       | Workspace installs and root scripts are available |
| Configure strict TypeScript and linting | `setup`, `quality`     | Typecheck, lint, and format checks run locally    |
| Bootstrap React web application         | `frontend`, `setup`    | Web app renders a stable app shell                |
| Bootstrap Express API                   | `backend`, `setup`     | Versioned health endpoint and error handler work  |
| Configure PostgreSQL and Drizzle        | `database`, `setup`    | Migration workflow works against local database   |
| Add GitHub Actions CI                   | `ci`, `quality`        | Required checks run on pull requests              |

## Definition of Done

A feature is Done only when:

- Acceptance criteria are met.
- Input is validated at the API boundary.
- Authorization and tenant scope are enforced server-side.
- Success, empty, loading, and failure UI states are handled where applicable.
- Relevant unit/integration/E2E tests are added or updated.
- Formatting, lint, type-check, and build pass.
- Documentation and API contracts are updated.
- The pull request explains the change, design choices, test evidence, and any follow-up work.
