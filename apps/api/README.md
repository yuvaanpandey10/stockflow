# @stockflow/api

Express 5 + TypeScript API backed by PostgreSQL and Drizzle ORM.

## Local development

Create `apps/api/.env` from the example below. Keep real secrets out of Git.

```dotenv
NODE_ENV=development
PORT=4000
CLIENT_URL=http://localhost:5173
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
SESSION_SECRET=replace-with-a-random-secret-of-at-least-32-characters
```

From the repository root:

```powershell
pnpm install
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

Generate and review migrations before applying them:

```powershell
pnpm --filter @stockflow/api db:generate
pnpm --filter @stockflow/api db:migrate
```

Do not use `db:push` against shared or production databases.
