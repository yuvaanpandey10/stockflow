# StockFlow

**A multi-tenant inventory and sales management platform for small retail businesses.**

StockFlow is a portfolio-grade full-stack application for managing products, stock movements, sales, and team access. It is being developed as a **modular monolith** with a TypeScript React frontend, a TypeScript Express API, and PostgreSQL.

> **Project status:** Planning and repository foundation. Product functionality has not been implemented yet.

## Product goals

- Give a small business a reliable view of its products and stock.
- Record sales without allowing inventory to become negative.
- Keep an auditable history of stock changes and important user actions.
- Isolate each business workspace so one shop cannot access another shop's data.
- Demonstrate professional engineering practices: documented decisions, tests, CI, security controls, and a reproducible setup.

## Planned technology

| Area                 | Technology                   |
| -------------------- | ---------------------------- |
| Language             | TypeScript (strict mode)     |
| Web                  | React, Vite, Tailwind CSS    |
| Routing and data     | React Router, TanStack Query |
| Forms and validation | React Hook Form, Zod         |
| API                  | Node.js, Express             |
| Database             | PostgreSQL, Drizzle ORM      |
| Testing              | Vitest, Playwright           |
| Workspace            | pnpm monorepo                |
| CI                   | GitHub Actions               |

The repository currently pins Node.js 26.13.0, pnpm 12.30.1, and Prettier 3.10.3. Application dependency versions will be selected and locked in Phase 1. See [Architecture](docs/ARCHITECTURE.md) for the rationale and boundaries.

## Documentation

- [Product requirements](docs/PRD.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database design](docs/DATABASE.md)
- [Development roadmap](docs/DEVELOPMENT-ROADMAP.md)
- [Architecture decision records](docs/adr/)

## Planned repository layout

```text
apps/
  web/                 React application
  api/                 Express API
packages/
  contracts/           Shared request/response schemas and types
docs/                  Product and engineering documentation
e2e/                   Browser-level tests
.github/               Issue and pull request templates
```

## Local development

The application workspace is not wired up yet. The root package currently supports formatting checks only. Web/API package scripts, database migrations, and full local setup instructions will be added in Phase 1. Copy `.env.example` to `.env` when the application is implemented; never commit `.env` or real secrets.

## Engineering workflow

1. Pick a scoped issue from the GitHub Project board.
2. Create a branch using `feat/`, `fix/`, `docs/`, or `chore/`.
3. Implement the smallest complete change and add/update tests.
4. Run formatting, linting, type-checking, and relevant tests locally.
5. Open a pull request against `main`, complete the checklist, and review the diff.
6. Merge only after required CI checks pass.

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/), for example `feat(products): add product creation`.

## Project principles

- Prefer a clear modular monolith over premature microservices.
- Enforce tenant authorization on the server for every tenant-scoped operation.
- Treat completed sales and inventory movements as auditable business records.
- Keep money in integer minor units and avoid floating-point arithmetic.
- Make important write operations transactional and safe under concurrency.
- Never claim a feature, test, or deployment exists until it has actually been implemented and verified.

## License

No license has been selected yet. Choose one before publishing the repository as open source.
