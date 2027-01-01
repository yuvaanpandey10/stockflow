# @stockflow/api

StockFlow's Express 5 + TypeScript API, backed by PostgreSQL and Drizzle ORM.

## Responsibilities

The API is the trust boundary for application sessions, organization membership, role authorization, business validation, and transactional writes. The browser never supplies authoritative prices or authorization decisions. Organization IDs select a workspace; the API verifies membership and permissions on every protected request.

Firebase Authentication handles public email/password identity and verification. The API verifies Firebase ID tokens, synchronizes the verified identity to its user record, and issues the application's HTTP-only session cookie. See [Firebase Authentication](../../docs/FIREBASE_AUTH.md).

## Local development

The API runtime reads environment variables from the repository-root `.env`. Create it from the shared example:

```powershell
Copy-Item .env.example .env
```

Set `DATABASE_URL`, Firebase Admin credentials, and a unique local `SESSION_SECRET`. Keep secrets out of Git.

```powershell
pnpm install --frozen-lockfile
pnpm --filter @stockflow/api dev
```

## Database migrations

The Drizzle CLI reads `DATABASE_URL` from `apps/api/.env`, not the repository-root `.env`. Create that file from the shared example and point it at the same local database:

```powershell
Copy-Item .env.example apps/api/.env
pnpm --filter @stockflow/api db:generate
pnpm --filter @stockflow/api db:migrate
```

Review generated SQL before applying it. Do not use `db:push` against shared or production databases. The production start script applies committed migrations before starting the server; deployment policy must still ensure migrations are reviewed, backed up, and compatible with rolling application versions.

## Runtime configuration

Required production configuration includes `DATABASE_URL`, a unique `SESSION_SECRET` of at least 64 characters, an HTTPS `CLIENT_URL`, and `FIREBASE_SERVICE_ACCOUNT_JSON`. Configure email delivery and file-storage integrations only when their corresponding features are enabled. See the root [environment example](../../.env.example) and [deployment guide](../../docs/DEPLOYMENT.md).

## API security

- Firebase Admin verifies identity tokens and account status.
- PostgreSQL-backed session cookies are HTTP-only, Secure in production, and use the configured cross-origin cookie policy.
- Mutating requests are checked against the trusted frontend Origin.
- CORS is restricted to the configured frontend origin.
- Authentication-sensitive endpoints are rate-limited.
- Zod validates external input and shared contracts define stable API shapes.
- Tenant membership and role permissions are enforced server-side.
- Structured request logs avoid credentials, cookies, and raw tokens.

## Scripts

- `dev` — run the API with TSX watch mode.
- `build` — compile TypeScript.
- `start` — apply committed migrations and start the compiled server.
- `test` — run Vitest API tests.
- `db:generate` / `db:migrate` — generate and apply Drizzle migrations.
- `db:studio` — open Drizzle Studio.
