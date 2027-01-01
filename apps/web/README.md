# @stockflow/web

StockFlow's browser application, built with React 19, TypeScript, Vite, Tailwind CSS, and React Router. It provides the public product pages and authenticated workspace for shop settings, team access, products, inventory, sales, dashboard, and reports.

## Runtime and deployment

The web application is a Vite-built React application with a Cloudflare Pages Function at `functions/api/[[path]].ts` for same-origin API proxying and `functions/[[path]].ts` for server-rendered route/bootstrap handling. The Pages deployment must set the API origin and public Firebase web configuration in its build/runtime environment. Never place Firebase Admin credentials, database URLs, or other server secrets in frontend variables.

See [Deployment](../../docs/DEPLOYMENT.md) for the currently documented hosting topology and [Firebase Authentication](../../docs/FIREBASE_AUTH.md) for client configuration.

## Development

From the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @stockflow/web dev
```

## Scripts

- `pnpm --filter @stockflow/web dev` — start Vite development server.
- `pnpm --filter @stockflow/web typecheck` — type-check application and Vite configuration.
- `pnpm --filter @stockflow/web build` — type-check and create the production build.
- `pnpm --filter @stockflow/web preview` — preview the built application locally.

## Structure

- `src/App.tsx` — application shell and route definitions.
- `src/pages` — public and route-level pages.
- `src/features` — feature-oriented workspace pages and workflows.
- `src/auth` — Firebase identity integration and application session bootstrap.
- `src/index.css` — global styles and design foundations.
- `functions/api/[[path]].ts` — same-origin API proxy.
- `functions/[[path]].ts` — Cloudflare Pages request handling and server rendering.
