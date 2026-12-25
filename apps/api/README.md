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
