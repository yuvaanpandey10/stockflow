import { Link } from "react-router";

function NotFoundPage() {
  return (
    <section className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center text-center">
      <p className="text-sm font-semibold tracking-[0.16em] text-indigo-700 uppercase">
        Error 404
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
        This page is off the map.
      </h1>
      <p className="mt-3 text-sm leading-6 text-slate-500">
        The page may have moved, or the address may be incorrect.
      </p>
      <Link
        className="mt-7 inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        to="/"
      >
        Back to overview
      </Link>
    </section>
  );
}

export default NotFoundPage;
