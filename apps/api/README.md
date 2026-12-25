# @stockflow/api

Express 5 + TypeScript API backed by PostgreSQL and Drizzle ORM.

## Local development

The API runtime reads environment variables from the repository-root `.env` file. From the repository root, create it from the shared example:

```powershell
Copy-Item .env.example .env
```

Set `DATABASE_URL` to your local PostgreSQL database and replace the example `SESSION_SECRET` with a random local value of at least 32 characters. Keep real secrets out of Git.

Run the API from the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @stockflow/api dev
```

## Authentication endpoints

- `POST /api/v1/auth/register` — create an account and establish a session.
- `POST /api/v1/auth/login` — verify credentials and rotate the session.
- `GET /api/v1/auth/me` — return the authenticated user's safe profile.
- `POST /api/v1/auth/logout` — revoke the current server-side session.

Browser mutations must send an `Origin` header matching `CLIENT_URL`. The API uses an HttpOnly, SameSite=Lax cookie. Production uses a Secure `__Host-` cookie; local HTTP development uses a separate non-prefixed cookie name.

Passwords are hashed with Argon2id. Session tokens are 256-bit random values; only an HMAC-SHA-256 verifier is stored in PostgreSQL. Never log session cookies, passwords, or signing secrets.

## Database migrations

The Drizzle CLI reads `DATABASE_URL` from `apps/api/.env` (not the repository-root `.env`). Create that file from the shared example and keep its database URL pointed at the same local database used by the API:

```powershell
Copy-Item .env.example apps/api/.env
```

Generate and review migrations before applying them:

```powershell
pnpm --filter @stockflow/api db:generate
pnpm --filter @stockflow/api db:migrate
```

Do not use `db:push` against shared or production databases.


## Isolated portfolio reviewer demo

The portfolio reviewer environment must use its own Neon project and its own Render API service. Never point the demo service at the existing preview or production database. The demo account is a manager in one fictional shop, so its permissions are limited to that isolated demo tenant; it is not an owner account and cannot access other environments.

The demo API runs committed migrations and then the additive seed command at startup:

```bash
pnpm --filter @stockflow/api db:migrate
pnpm --filter @stockflow/api seed:demo
pnpm --filter @stockflow/api start
```

Configure these variables only in the dedicated demo API service's secret environment:

- `DATABASE_URL`: direct connection to the dedicated `stockflow_demo` database.
- `DEMO_SEED_DATABASE_NAME=stockflow_demo`.
- `DEMO_SEED_DATABASE_HOST`: the exact hostname for the dedicated demo Neon project.
- `DEMO_SEED_CONFIRMATION=SEED_ONLY_IN_ISOLATED_STOCKFLOW_DEMO`.
- `DEMO_ACCOUNT_EMAIL` and `DEMO_ACCOUNT_PASSWORD` (at least 16 characters).
- `DEMO_ORGANIZATION_NAME` and `DEMO_ORGANIZATION_SLUG`.
- `NODE_ENV=production`, `CLIENT_URL`, and a unique `SESSION_SECRET` of at least 32 characters.

The seed checks the database name, exact database hostname, explicit confirmation value, and production runtime before writing. It uses Argon2id for the account password. It creates fictional categories, products, opening stock movements, and sample sales. Re-running it is safe: stable keys and unique constraints prevent duplicate seed records, and existing records are not reset or overwritten. The script contains no delete, truncate, or reset operation. **Do not delete or reset demo records unless the maintainer explicitly authorizes it.**

The account is assigned the existing `manager` role. This supports the product and stock workflows while keeping owner-only sale cancellation unavailable. The account's password is set only when the account is first inserted; changing the environment variable later does not rotate an existing password. Keep the password only in the Render secret store and share it with reviewers through a private channel.

The dedicated frontend is built with `VITE_API_ORIGIN` set to the exact HTTPS origin of the demo API. Its API requests include credentials; the API's `CLIENT_URL` must be the exact frontend origin. The frontend service serves the built SPA with a history fallback and security response headers. The existing Cloudflare Pages preview configuration is not changed by this setup.

This environment is for fictional portfolio review only. It is not production, must not contain real customer data, and must not be used as a backup or staging copy of production data.
