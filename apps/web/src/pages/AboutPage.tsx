import { Link } from "react-router";

function AboutPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-dvh bg-surface px-5 py-14 sm:px-8"
    >
      <article className="mx-auto max-w-3xl">
        <Link to="/" className="text-sm font-semibold text-link">
          ← StockFlow
        </Link>
        <p className="mt-10 text-xs font-bold tracking-[0.18em] text-link">
          THE PRODUCT
        </p>
        <h1 className="mt-3 text-fg sf-page-title">About StockFlow</h1>
        <p className="mt-6 text-base leading-8 text-fg-muted">
          StockFlow brings product catalogue management, inventory control,
          checkout, and sales reporting together for retail businesses. It gives
          owners and teams a shared operational workspace with clear records of
          what is available, what changed, and what has been sold.
        </p>
        <p className="mt-4 text-base leading-8 text-fg-muted">
          Workspaces are isolated by organization membership. Role-based access
          protects owner controls, while transactional inventory and sales
          workflows preserve the history behind business records.
        </p>
        <p className="mt-4 text-base leading-8 text-fg-muted">
          StockFlow is under active development. Core application workflows are
          implemented, and production operations are still being hardened.
          Availability, backup, recovery, and support commitments will be
          published only when they have been formally established.
        </p>
        <Link
          to="/features"
          className="mt-8 inline-flex min-h-11 items-center rounded-lg border border-line px-5 text-sm font-semibold text-fg-muted"
        >
          Explore features
        </Link>
      </article>
    </main>
  );
}
export default AboutPage;
