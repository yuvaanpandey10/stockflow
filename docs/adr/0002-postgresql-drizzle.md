# ADR 0002: Use PostgreSQL with Drizzle ORM

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

Inventory and sales require relational constraints, multi-row transactions, consistent concurrent writes, and useful query capabilities. The application should also keep SQL understandable to a developer reviewing the repository.

## Decision

Use PostgreSQL as the system of record and Drizzle ORM for typed schema definitions, migrations, and database operations.

## Consequences

- Relational constraints and transactions protect important invariants.
- Drizzle provides TypeScript-aware queries while keeping SQL concepts visible.
- Migrations must be committed and reviewed like application code.
- Integration tests should run against PostgreSQL rather than relying only on an in-memory substitute.


## Tenant and inventory model clarification (2026-12-21)

The database tenant is named `organizations` consistently. “Shop” remains acceptable product/UI language, but database ownership columns and authorization scope use `organization_id`. This supports future multiple-location businesses without changing the tenant identity.

The initial schema includes organizations, users, memberships, categories, products, and stock movements. Product balances are maintained alongside an append-only application ledger and changed in the same transaction. Money uses bigint minor units; stock uses whole-number integer quantities for the MVP. Currency is configured per organization and snapshotted on orders when the order module is introduced.

Schema changes use generated, reviewed SQL migrations committed to source control. Shared and production databases are changed through migrations, not direct schema push.
