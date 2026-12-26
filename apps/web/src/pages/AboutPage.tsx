import { Link } from "react-router";

function AboutPage() {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-screen bg-white px-5 py-14 sm:px-8"
    >
      <article className="mx-auto max-w-3xl">
        <Link to="/" className="text-sm font-semibold text-indigo-700">
          ← StockFlow
        </Link>
        <p className="mt-10 text-xs font-bold tracking-[0.18em] text-indigo-700">
          ABOUT THE PROJECT
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
          About StockFlow
        </h1>
        <p className="mt-6 text-base leading-8 text-slate-600">
          StockFlow is a portfolio project exploring a clear, connected workflow
          for small-business product catalogues, inventory movements, checkout,
          and sales reporting.
        </p>
        <p className="mt-4 text-base leading-8 text-slate-600">
          The application focuses on practical day-to-day records: product
          details, current stock, changes to stock, completed sales, and
          date-based summaries.
        </p>
        <p className="mt-4 text-base leading-8 text-slate-600">
          This project is provided as a demonstration and should not be treated
          as a production service or as a substitute for professional accounting
          or inventory systems.
        </p>
        <Link
          to="/features"
          className="mt-8 inline-flex min-h-11 items-center rounded-lg border border-slate-200 px-5 text-sm font-semibold text-slate-700"
        >
          Explore features
        </Link>
      </article>
    </main>
  );
}
export default AboutPage;
