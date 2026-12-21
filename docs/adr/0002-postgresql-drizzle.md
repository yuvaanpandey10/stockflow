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
