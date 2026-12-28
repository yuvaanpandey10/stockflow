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

The portfolio reviewer environment must use its own Neon project and its own Render API service. Never point the demo service at the existing preview or production database. The demo account is an owner in one fictional shop, so it can manage that isolated demo tenant; it cannot access other shops or environments.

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
- `NODE_ENV=production`, `DEMO_MODE=true`, `CLIENT_URL`, and a unique `SESSION_SECRET` of at least 32 characters.

Password reset and email verification delivery use Resend. Configure `RESEND_API_KEY` and `AUTH_EMAIL_FROM` on the API service; production startup refuses to run without both. Verify a sender domain with Resend and use an address on that verified domain before allowing public registration. The reset request endpoint intentionally returns the same response for existing and unknown email addresses.\n\nThe seed checks the database name, exact database hostname, explicit confirmation value, and production runtime before writing. It uses Argon2id for the account password. It creates fictional categories, products, opening stock movements, and sample sales. Re-running it is safe: stable keys and unique constraints prevent duplicate seed records, and existing records are not reset or overwritten. The script contains no delete, truncate, or reset operation. **Do not delete or reset demo records unless the maintainer explicitly authorizes it.**

The account is assigned the `owner` role so the demo can exercise product, stock, and sale workflows, including owner-only sale cancellation. `DEMO_MODE=true` disables public account registration, and the existing authentication limiter allows at most 10 credential attempts per 15-minute window. The database is isolated and contains fictional data only.

The account's password is set only when the account is first inserted; changing the environment variable later does not rotate an existing password. Render Shell is not available on the free plan, so the repository includes a protected manual GitHub Actions workflow at `.github/workflows/rotate-demo-password.yml`. To enable it, create a GitHub environment named `stockflow-demo-maintenance`, restrict deployments to the `main` branch, and require reviewer approval before jobs can access its secrets. Add these environment secrets (never repository variables or workflow inputs): `STOCKFLOW_DEMO_DATABASE_URL` (the dedicated demo API's exact `DATABASE_URL`), `STOCKFLOW_DEMO_DATABASE_HOST` (the exact host configured for `DEMO_SEED_DATABASE_HOST`), and `STOCKFLOW_DEMO_PASSWORD` (a new random password of 16–128 characters). Keep the same password in the demo API's Render `DEMO_ACCOUNT_PASSWORD` secret. Do not paste secrets into GitHub issues, pull requests, chat, or logs. After the workflow is merged, run **Actions → Rotate isolated demo reviewer password → Run workflow**, selecting `main`; approve the environment gate. The guarded script verifies the exact `stockflow_demo` database name and hostname, hashes the password with Argon2id, and revokes existing sessions. The workflow runs only from `main`, has read-only repository permissions, disables checkout credentials, and serializes rotations. Do not run it against another environment. If the environment protection or secrets are not configured, the job must not be run.

There is no automated data reset. Keep the seed dataset and all reviewer-created demo records. If the data is damaged, preserve the current state and ask the maintainer before any restore or reset. No reset, truncate, or delete command is provided.

The dedicated frontend is built with `VITE_API_ORIGIN` set to the exact HTTPS origin of the demo API and `VITE_DEMO_MODE=true` to hide the registration path. Its API requests include credentials; the API's `CLIENT_URL` must be the exact frontend origin. The frontend service serves the built SPA with a history fallback and security response headers. The existing Cloudflare Pages preview configuration is not changed by this setup.

This environment is for fictional portfolio review only. It is not production, must not contain real customer data, and must not be used as a backup or staging copy of production data.
