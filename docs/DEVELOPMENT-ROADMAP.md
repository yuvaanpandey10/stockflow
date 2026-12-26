# StockFlow — Development Roadmap

- **Status:** StockFlow v1.0.0 portfolio release is published; production-scale validation and production release operations remain pending
- **Last updated:** 2026-12-26

The roadmap is ordered by dependency and risk, not by visual appeal. A phase is complete only when its acceptance criteria are met and the relevant tests pass.

## Phase 0 — Product and engineering plan

**Deliverables:** PRD, architecture, database design, roadmap, initial ADRs, repository conventions.

- [x] Review and accept the first-release core scope (2026-12-24): login and shop creation; product management; stock management; sales and checkout; dashboard and reports. See the approved scope in the PRD.
- [x] Document and implement the owner/staff permission matrix; first-release Staff restrictions are fixed, with no shop-configurable overrides (2026-12-24).
- [x] Review and document the data model and transaction boundaries.
- [x] Create the GitHub repository.
- [ ] Create or verify the GitHub project board.
- [x] Add repository issue labels and issue templates.

**Exit criteria:** the approved first-release feature boundaries and critical business invariants are documented; unresolved role-policy or operational decisions are tracked separately and do not silently expand the approved feature scope.

## Phase 1 — Monorepo and developer experience

- [x] Initialize the pnpm workspace and root development/build/format scripts.
- [x] Create the `apps/web` and `apps/api` workspace packages.
- [x] Create `packages/contracts` as a consumable workspace package with shared Zod request schemas, inferred types, public response DTOs, and a build.
- [x] Configure TypeScript strict mode and shared compiler options.
- [x] Set up React, Vite, Tailwind CSS, and React Router.
- [x] Set up the Express API with `/api/health` and centralized error handling.
- [x] Configure Drizzle and the documented local PostgreSQL development environment.
- [x] Add ESLint and a repository lint script for application and shared-contract TypeScript source.
- [x] Add Prettier, Vitest, and Playwright.
- [x] Add `.env.example`, environment validation, and a secret-safe `.gitignore`.
- [x] Add GitHub Actions for install, format check, tests, TypeScript checks through builds, and builds.
- [x] Add lint execution to the required GitHub Actions workflow.

**Exit criteria:** clean checkout can be installed and started using documented commands; web and API health checks work; CI passes.

## Phase 2 — Identity, shops, and authorization

- [x] Implement user registration and login.
- [x] Add secure server-side sessions and sign-out.
- [x] Create shop and owner membership in one transaction.
- [x] Add active-shop selection and membership checks.
- [x] Implement owner/staff permission policies.
- [x] Add security headers, CORS, rate limits, and CSRF protection.
- [x] Add cross-tenant access tests.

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
- [x] Add shop-local today's sales, cost-based stock valuation, low-stock product alerts, and recent inventory activity alongside sales summaries.
- [x] Build charts with accessible alternatives, including a screen-reader data table for the seven-day trend.\n- [x] Display dashboard sales days in the shop's configured timezone and expose the cost-price coverage caveat for stock valuation.
- [x] Add date range filters and CSV export.
- [x] Capture and review a repeatable synthetic query-plan baseline; existing sales/reversal indexes are used effectively and no additional index change was justified by the measured demo-scale workload (see the [query-plan review and baseline](QUERY-PERFORMANCE-REVIEW.md)). Production-scale validation remains outside this synthetic benchmark.

**Exit criteria:** figures reconcile with orders and inventory; dashboard is useful at demo dataset size.

## Phase 7 — Production hardening

- [x] Complete unit, integration, API, and E2E coverage for critical flows.
- [x] Add browser E2E smoke coverage for owner onboarding, product creation, stock receipt, and sale checkout.
- [x] Review authorization and tenant-boundary tests.
- [x] Run dependency review, CodeQL, and repository secret scanning in CI (Gitleaks).
- [x] Add structured logs and request IDs.
- [x] Integrate privacy-minimized Sentry server error reporting; readiness endpoint and database-failure tests already exist.
- [x] Enforce production startup requirements for a non-development session secret, `DATABASE_URL`, and an HTTPS `CLIENT_URL`.
- [x] Create a Sentry issue alert and confirm receipt of a test notification email (maintainer-reported 2026-12-24; verifies the test notification path only).
- [x] Review Sentry project access (maintainer is the sole listed Owner) and verify an application-generated API error event plus alert notification in isolated staging (2026-12-25; issue #100).
- [x] Document backup/restore and deployment procedures.

- **Deferred operational work (maintainer decision, 2026-12-24):** Do not configure database snapshots/PITR or run a restore drill as part of the current work. This is a deferral, not completion: no backup schedule or successful restore has been verified. Revisit before public production launch; the production-hardening checklist remains a launch gate.
- [x] Add automated axe accessibility scans, keyboard-focus assertions, responsive viewport checks, and critical-flow E2E coverage in Chromium, Firefox, and WebKit.
- [x] Complete maintainer-reported keyboard-only and mobile/tablet responsive checks (2026-12-24; detailed environment/results are not yet recorded in the manual checklist).
- [x] Complete maintainer-reported manual screen-reader testing (2026-12-24). The tester confirmed the pass is complete; screen-reader/browser/OS versions and per-workflow results have not yet been recorded in the manual checklist.

**Exit criteria:** all required CI checks pass; no known critical/high-severity security issue remains unresolved; deployment and restore procedures are tested.

## Phase 8 — Public portfolio release

- [x] Document and deploy the original portfolio preview (Cloudflare Pages frontend, Render API, Neon database) and the separate isolated Render demo.
- [x] Seed the isolated portfolio demo with fictional data and document the reviewer walkthrough.
- [x] Create a restricted reviewer demo path without publishing credentials.
- [ ] Add reviewed screenshots to `docs/assets/portfolio/`; a walkthrough video is optional and is not a release blocker.
- [x] Complete README setup, architecture, ER diagram, API reference, deployment guidance, and known limitations.
- [ ] Ask at least one target user to test the workflow where feasible; no target-user feedback is currently recorded.
- [x] Publish the first release, [StockFlow v1.0.0](https://github.com/yuvaanpandey10/stockflow/releases/tag/v1.0.0) (2026-12-26).

Production hosting, production secrets, backup/restore, production monitoring, and production acceptance remain separate launch gates; the portfolio release does not mark them complete.

**Exit criteria:** a reviewer can explore the live portfolio application, understand the system, inspect the source, and reproduce local setup.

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
