import { Link } from "react-router";

function NotFoundPage() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12"
      id="main-content"
      tabIndex={-1}
    >
      <section
        aria-labelledby="not-found-title"
        className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm sm:px-12"
      >
        <div
          aria-hidden="true"
          className="mx-auto flex size-20 items-center justify-center rounded-2xl bg-indigo-50 text-3xl font-bold tracking-tight text-indigo-700"
        >
          404
        </div>
        <p className="mt-7 text-xs font-semibold tracking-[0.18em] text-indigo-700 uppercase">
          Page not found
        </p>
        <h1
          id="not-found-title"
          className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl"
        >
          This page is off the map.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">
          The address may be incorrect, or the page may have moved. Head back to
          StockFlow and continue from your workspace.
        </p>
        <Link
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          to="/"
        >
          Back to overview
        </Link>
      </section>
    </main>
  );
}

export default NotFoundPage;
