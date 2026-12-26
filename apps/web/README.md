# @stockflow/web

The StockFlow browser application, built with React 19, TypeScript, Vite, Tailwind CSS, and React Router. It provides the authenticated shop workspace, product catalogue, inventory, sales, dashboard, and reporting interfaces.

## Deployment

The original frontend preview is hosted on Cloudflare Pages:

- **Original web application:** https://stockflow-web-a02.pages.dev/
- **Original API:** https://stockflow-api-gxh1.onrender.com
- **Separate portfolio demo:** https://stockflow-demo-web.onrender.com/

The Cloudflare Pages Function in `functions/api/[[path]].ts` proxies same-origin `/api/*` requests to the configured `API_ORIGIN`. See the repository's [deployment guide](../../docs/DEPLOYMENT.md) for the hosting configuration and limitations. The original preview is not approved for production use.

## Development

From the repository root:

```powershell
pnpm install
pnpm --filter @stockflow/web dev
```

Vite prints the local development URL after the server starts.

## Available scripts

- `pnpm --filter @stockflow/web dev` — start the development server.
- `pnpm --filter @stockflow/web typecheck` — type-check application and Vite configuration.
- `pnpm --filter @stockflow/web build` — type-check and create the production build.
- `pnpm --filter @stockflow/web preview` — preview the production build locally.

## Structure

- `src/App.tsx` — application shell and route definitions.
- `src/pages` — route-level page components.
- `src/index.css` — Tailwind import and global design foundations.
- `vite.config.ts` — React and Tailwind Vite plugins.
- `functions/api/[[path]].ts` — Cloudflare Pages Function that proxies API requests.
