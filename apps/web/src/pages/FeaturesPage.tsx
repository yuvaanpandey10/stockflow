import { Link } from "react-router";

const items = [
  [
    "Product catalogue",
    "Create, edit, archive, search, and review product details.",
  ],
  [
    "Inventory control",
    "Review stock levels, receive stock, make adjustments, and inspect movement history.",
  ],
  [
    "Sales and checkout",
    "Build a cart, complete checkout, review recent sales, and cancel eligible sales.",
  ],
  [
    "Business reporting",
    "Review sales totals by date range, daily sales, low-stock products, and export sales as CSV.",
  ],
];

function FeaturesPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-slate-50 px-5 py-14 sm:px-8"
    >
      <div className="mx-auto max-w-5xl">
        <Link to="/" className="text-sm font-semibold text-indigo-700">
          ← StockFlow
        </Link>
        <p className="mt-10 text-xs font-bold tracking-[0.18em] text-indigo-700">
          WHAT YOU CAN DO
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
          StockFlow features
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
          A practical set of tools for managing products, stock, checkout, and
          business reporting.
        </p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {items.map(([title, description], index) => (
            <article
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <span className="text-sm font-bold text-indigo-700">
                0{index + 1}
              </span>
              <h2 className="mt-4 text-xl font-semibold text-slate-950">
                {title}
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                {description}
              </p>
            </article>
          ))}
        </div>
        <Link
          to="/login"
          className="mt-10 inline-flex min-h-11 items-center rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white"
        >
          Sign in to StockFlow
        </Link>
      </div>
    </main>
  );
}
export default FeaturesPage;
