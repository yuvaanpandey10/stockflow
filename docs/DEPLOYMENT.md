# StockFlow deployment

StockFlow uses Neon PostgreSQL for its existing database, Render for the Express API, and Cloudflare Pages for the React frontend.

## Render API service

Create a web service from `https://github.com/yuvaanpandey10/stockflow` on `main`:

- Name: `stockflow-api`
- Region: Singapore
- Plan: Free
- Runtime: Node
- Build command: `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @stockflow/api build`
- Start command: `pnpm --filter @stockflow/api start`
- Health check: `/api/health/ready`

Set these environment variables in the Render service:

- `NODE_ENV=production`
- `CLIENT_URL=https://stockflow.pages.dev` (replace with the exact Pages/custom domain origin if it differs)
- `DATABASE_URL`: the StockFlow Neon `neondb` connection string, using the pooled hostname and the dedicated `stockflow_app` role
- `SESSION_SECRET`: a unique random secret of at least 32 characters

Do not use a different Neon project or a Render-managed database for this deployment.

## Cloudflare Pages frontend

Create a Pages project named `stockflow` connected to this GitHub repository and the `main` branch. Use the repository root as the project root:

- Build command: `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @stockflow/web build`
- Build output directory: `apps/web/dist`
- Functions directory: `apps/web/functions`

Set these Pages environment variables for production:

- `NODE_VERSION=26.15.1` (matches the repository's `.node-version`)
- `PNPM_VERSION=12.30.1`
- `API_ORIGIN=https://stockflow-api.onrender.com` (use the actual Render service hostname)

The Pages Function at `apps/web/functions/api/[[path]].ts` proxies same-origin `/api/*` requests to Render. This keeps the browser session cookie on the Pages origin and avoids cross-site cookie restrictions.

## Deployment order and verification

1. Configure the Render service environment variables, then deploy the API.
2. Verify `https://<render-host>/api/health/ready` returns HTTP 200.
3. Create the Cloudflare Pages project and set its environment variables.
4. Verify the Pages URL, registration/login, session persistence, logout, and authenticated API calls.

Never commit database credentials or session secrets to Git.
