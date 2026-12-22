# @stockflow/web

The StockFlow browser application, built with React, TypeScript, Vite, Tailwind CSS, and React Router.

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

The current overview is a UI foundation only. Live workspace data, authentication, and business workflows will be introduced in later milestones.
