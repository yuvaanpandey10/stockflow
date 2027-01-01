import { Link, useNavigate } from "react-router";

function NotFoundPage() {
  const navigate = useNavigate();

  const handleGoBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="min-h-dvh bg-white px-5 py-8 text-center text-slate-900"
    >
      <header className="mx-auto w-full max-w-6xl text-left">
        <Link
          to="/"
          className="inline-flex items-center text-lg font-bold tracking-tight text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          StockFlow
        </Link>
      </header>

      <section
        aria-labelledby="not-found-title"
        className="mx-auto flex min-h-[calc(100dvh-100px)] w-full max-w-3xl flex-col items-center justify-center py-12"
      >
        <img
          src="/images/image_20379979.jpg"
          alt=""
          aria-hidden="true"
          className="mb-8 h-auto w-full max-w-2xl object-contain"
        />

        <h1
          id="not-found-title"
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          Oops! Page not found
        </h1>

        <p className="mt-3 max-w-md text-sm leading-6 text-slate-500 sm:text-base">
          We couldn't find the page you're looking for. It may have been moved,
          deleted, or the address might be incorrect.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Back to Home
          </Link>

          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Go Back
          </button>
        </div>
      </section>
    </main>
  );
}

export default NotFoundPage;
