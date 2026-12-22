# ADR 0001: Use a modular monolith

- **Status:** Accepted
- **Date:** 2026-12-21

## Context

StockFlow is a portfolio project with a small initial domain and one primary developer. The product needs clear domain boundaries, but separate services would add deployment, networking, observability, and data-consistency costs before there is a scale or team need.

## Decision

Build one Express API and one PostgreSQL database. Organize API code into business modules (`auth`, `shops`, `products`, `inventory`, `orders`, etc.) with explicit service boundaries. Keep the React app and shared contracts in a pnpm monorepo.

## Consequences

- Simpler local development and deployment.
- Transactions across order, stock, and audit records are straightforward.
- Module boundaries can be tested and refactored independently.
- A future service extraction remains possible if justified by measured requirements.
- The API must avoid a large unstructured global module and cross-module database coupling.
