# StockFlow theming

StockFlow uses two explicit semantic themes in `apps/web/src/styles/theme-light.css` and `theme-dark.css`. Each theme defines the same token contract:

- Surfaces: `canvas`, `surface`, `surface-raised`, `surface-muted`
- Text and borders: `text`, `text-muted`, `text-subtle`, `border`, `border-strong`
- Brand: `brand`, `brand-hover`, `brand-soft`, `on-brand`
- Status colors: `success`, `warning`, `danger`, and `info`, each with `soft`, `text`, `solid`, and `on-solid`
- Overlay and elevation: `overlay`, `shadows`
- Loading: `skeleton`
- Hero surfaces: `hero-background`, `hero-text`, `hero-muted-text`, `hero-border`, and `hero-glow`

The tokens are exposed to Tailwind v4 from `src/index.css` through `@theme inline`. Components should use semantic utility classes such as `bg-surface`, `text-fg`, `text-fg-muted`, `border-line`, `bg-brand-soft`, and `text-danger-text`. Hero panels use `bg-hero` and hero semantic text tokens.

## Required rule

**New UI must use semantic theme tokens only.** Do not add fixed palette utility classes (for example, `bg-white`, `text-slate-900`, or `border-indigo-200`) or raw hex/rgb/hsl colors in TSX. Add or adjust a semantic token in both theme files when a new visual role is required. Do not solve theme differences with per-page dark-mode patches.

Run `pnpm check:theme` before submitting UI changes. This check scans web TSX/TS source for fixed palette classes and raw color values. The theme definition CSS files are the intentional location for palette values; print styles set a light-only token palette so invoices remain legible on paper.

## Theme selection

The preference is stored under `stockflow-theme` as `system`, `light`, or `dark`. The HTML bootstrap applies the saved preference (or the operating-system preference) before first paint. The in-app control keeps the selected preference synchronized and updates the browser color-scheme and theme-color metadata.
