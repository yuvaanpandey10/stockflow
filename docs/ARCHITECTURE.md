# StockFlow — Architecture

- **Status:** Implemented architecture baseline; forward-looking recommendations are identified as such
- **Architecture style:** Modular monolith + TypeScript monorepo
- **Last updated:** 2026-12-24

## 1. Architecture overview

StockFlow uses one web client, one HTTP API, and one PostgreSQL database. The API is structured as business modules rather than a collection of generic controllers. This keeps deployment and local development simple while preserving clear boundaries that can be tested independently.

```mermaid
flowchart TB
    Browser[React + TypeScript web app]
    Contracts[Shared Zod contracts and API types]
    API[Express API]
    Auth[Authentication and authorization]
    Modules[Business modules\norganizations · products · inventory · orders · reports]
    DB[(PostgreSQL)]

    Browser --> Contracts
    Browser -->|HTTPS / JSON| API
    API --> Contracts
    API --> Auth
    Auth --> Modules
    Modules --> DB
```

## 2. Technology choices

| Concern                | Choice                    | Reason                                                                                        |
| ---------------------- | ------------------------- | --------------------------------------------------------------------------------------------- |
| Language               | TypeScript strict mode    | Shared type safety and better refactoring confidence                                          |
| Workspace              | pnpm workspaces           | Efficient monorepo package management                                                         |
| Frontend               | React 19 + Vite           | Component-based SPA with a fast development/build cycle                                       |
| Styling                | Tailwind CSS              | Consistent utility-based design system                                                        |
| Routing                | React Router 8            | Explicit route and layout composition                                                         |
| Server state           | Feature-level API state   | Keep server data handling close to the feature; introduce a cache library only when justified |
| Forms                  | React forms + Zod         | Client-side feedback backed by shared runtime API validation                                  |
| API                    | Express 5                 | Small, explicit HTTP layer and broad ecosystem                                                |
| Validation/contracts   | Zod 4 in a shared package | Runtime validation and inferred TypeScript types at trust boundaries                          |
| Database               | PostgreSQL                | Relational integrity, transactions, row-level locking, and mature indexing                    |
| ORM/query layer        | Drizzle ORM               | Typed SQL-oriented schema and migrations                                                      |
| Unit/integration tests | Vitest                    | TypeScript-friendly test runner                                                               |
| Browser tests          | Playwright                | Test real user workflows in a browser                                                         |

Implemented package versions and dependency ranges are recorded in the workspace manifests and `pnpm-lock.yaml`. This document describes the current baseline; any proposed future component or infrastructure should be labeled as a recommendation rather than presented as an installed dependency.

## 3. Monorepo boundaries

```text
apps/
  web/                 React SPA; presentation and client-side navigation
  api/                 Express HTTP server and business modules
packages/
  contracts/           Zod input/output schemas and public API types
```

### Web application responsibilities

- Render UI and handle user interactions.
- Validate forms for helpful feedback (server validation remains authoritative).
- Call API endpoints through one typed API client.
- Use TanStack Query for server state; do not duplicate server state in global client stores without a demonstrated need.
- Never contain secrets or make authorization decisions.

### API responsibilities

- Parse and validate requests.
- Authenticate the session.
- Authorize the active organization and requested capability.
- Apply business rules in services.
- Read/write data through repositories or focused Drizzle queries.
- Map domain errors to stable HTTP error responses.
- Emit structured logs without sensitive values.

### Contracts package responsibilities

- Export request and response schemas used by both web and API.
- Export inferred types from schemas.
- Contain no database connection, secrets, browser code, or business-side effects.
- Keep internal database row types private to the API.

## 4. API layering

A module should follow this flow:

```text
HTTP route
  → authentication / tenant authorization middleware
  → request schema validation
  → controller (HTTP mapping only)
  → service (business rules and transaction orchestration)
  → repository / Drizzle queries
  → PostgreSQL
```

Do not introduce layers that merely forward arguments without adding a boundary or testability benefit. For simple read operations, a service may call a repository directly. Multi-step business writes belong in services and use one transaction.

## 5. Suggested module layout

```text
apps/api/src/
  app.ts
  server.ts
  config/
  db/
    schema/
    migrations/
    seeds/
  middleware/
  modules/
    auth/
      auth.routes.ts
      auth.controller.ts
      auth.service.ts
      auth.repository.ts
    organizations/
    memberships/
    products/
    inventory/
    orders/
    dashboard/
    activity/
  shared/
    errors/
    http/
    logging/
```

Frontend modules should be feature-oriented (`features/products`, `features/orders`, etc.) with shared UI primitives under `components/ui` and app-wide shell components under `components/layout`.

## 6. Authentication and session model

Proposed baseline:

- Email + password authentication.
- Password hashes using Argon2id with parameters selected against current OWASP guidance and production hardware.
- Opaque, cryptographically random session identifiers in HttpOnly cookies.
- Store an HMAC-SHA-256 hash of the session token (using a server-side pepper) in PostgreSQL rather than the raw token.
- Rotate session identifiers on sign-in and privilege changes; revoke on sign-out and account security events.
- Set `Secure` in production, a deliberate `SameSite` policy, and an appropriate cookie path/domain.
- Protect cookie-authenticated state-changing requests against CSRF.
- Configure CORS to explicit trusted origins; do not use wildcard origins with credentials.

Avoid storing bearer tokens in localStorage. Email verification and password reset need expiring, single-use tokens stored as hashes and must not reveal whether an email address is registered.

## 7. Multi-tenancy and authorization

- An `organization_memberships` relationship (stored in the `memberships` table) establishes the relationship between a user and an organization, including role and membership status.
- Every tenant-owned table includes `organization_id` directly or has a clearly documented parent relationship that provides tenant scope.
- The API derives tenant access from the authenticated session plus a membership lookup. A client-supplied organization identifier is a selector, never proof of authorization.
- Every repository/query for tenant-owned data includes the authorized `organization_id` in its predicate.
- Composite unique constraints and foreign keys should include `organization_id` where useful to prevent cross-organization references.
- Tests deliberately attempt horizontal privilege escalation across two organizations.
- PostgreSQL row-level security may be evaluated as defense in depth later, but is not a substitute for application-level authorization tests.

## 8. Inventory and order consistency

The product row holds the current on-hand balance for efficient reads. `stock_movements` is the append-only audit ledger. Both are updated in the same transaction.

Order creation must:

1. Validate and normalize all line items before starting expensive work.
2. Ensure all requested product IDs belong to the authorized organization and are active.
3. Lock affected product rows in deterministic product-ID order to reduce deadlock risk.
4. Re-read current balances while holding locks.
5. Reject any insufficient-stock line.
6. Insert the order and price snapshots.
7. Update balances and insert one linked movement per line.
8. Insert the activity record and complete the idempotency record.
9. Commit once all operations succeed.

Use integer quantities in the MVP and integer minor units for money. Store the organization's currency code and price snapshot on the order so later product price changes do not rewrite sales history.

Order cancellation should create compensating movements and preserve the original order. It must itself be transactional and idempotent.

## 9. HTTP API conventions

- Base path: `/api/v1`.
- JSON request and response bodies, except health endpoints.
- Consistent error envelope with stable machine-readable `code`, human-readable `message`, optional field errors, and `requestId`.
- Pagination: cursor-based pagination can be introduced where stable ordering is needed; offset pagination is acceptable for the initial small product list if bounded and deterministic.
- Sort fields must be allow-listed; never interpolate arbitrary client-provided SQL identifiers.
- Use ISO 8601 UTC timestamps in API responses.
- Use an idempotency key for sale creation.
- Expose an OpenAPI document for the public API surface.

## 10. Error handling and observability

- Central Express error middleware maps known domain errors to HTTP status codes.
- Unexpected errors return a generic message and request ID; stack traces are not returned to clients in production.
- Log structured events with request ID, actor ID (when safe), organization ID, route, status, and duration.
- Redact cookies, authorization headers, passwords, reset tokens, and other secrets.
- Add health and readiness endpoints. Readiness checks required dependencies without exposing configuration details.

## 11. Testing strategy

- Unit tests for pure domain logic (money arithmetic, permissions, stock calculations, validation).
- Integration tests against a real disposable PostgreSQL database for migrations, constraints, transactions, and tenant scoping.
- Concurrency tests for two sales competing for the same stock.
- API tests for status codes, error envelopes, session behavior, and authorization.
- Playwright E2E for owner onboarding, product creation, stock receipt, and sale creation.
- Seed predictable demo data for local development and the reviewer environment.

## 12. Deployment shape

Initial deployment is one web application, one API service, and one managed PostgreSQL database. The web app may be hosted separately from the API; configure the allowed origin and secure cookies accordingly. Use managed secrets, TLS, automated database backups, and a documented restore procedure. Do not add Redis, queues, or microservices until measured requirements justify them.

## 13. Architectural risks

| Risk                          | Mitigation                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------ |
| Cross-tenant data leak        | Tenant-scoped query helpers, authorization middleware, adversarial integration tests |
| Overselling under concurrency | Transaction + row locks + re-check stock inside transaction                          |
| Balance and ledger drift      | Update both in one transaction; add reconciliation tests/query                       |
| Duplicate sale on retry       | Idempotency key with unique constraint and replay-safe response                      |
| Session compromise            | HttpOnly cookies, hashed session tokens, rotation, expiry, CSRF protection           |
| Overengineering               | Modular monolith; defer non-MVP integrations and infrastructure                      |
