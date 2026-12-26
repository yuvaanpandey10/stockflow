import { Link } from "react-router";

const demoMode = import.meta.env.VITE_DEMO_MODE === "true";

const features = [
  {
    number: "01",
    title: "Keep your catalogue clear",
    description:
      "Create and update products, keep key details together, and find items quickly when your team needs them.",
    icon: "▦",
  },
  {
    number: "02",
    title: "Stay ahead of stock",
    description:
      "See current quantities, spot low-stock items, and record receipts or adjustments with a clear movement history.",
    icon: "▤",
  },
  {
    number: "03",
    title: "Make checkout simpler",
    description:
      "Build a sale from your product list, manage the cart, complete checkout, and review recent sales.",
    icon: "↗",
  },
  {
    number: "04",
    title: "Understand the bigger picture",
    description:
      "Bring sales and inventory into one overview, explore date-based reports, and export sales data as CSV.",
    icon: "◫",
  },
];

const workspaceAreas = [
  {
    label: "PRODUCTS",
    title: "Catalogue",
    note: "Items and details",
    icon: "▦",
  },
  {
    label: "INVENTORY",
    title: "Stock levels",
    note: "Quantities and changes",
    icon: "▤",
  },
  {
    label: "CHECKOUT",
    title: "Sales",
    note: "Cart and transactions",
    icon: "↗",
  },
  {
    label: "REPORTS",
    title: "Overview",
    note: "Trends and summaries",
    icon: "◫",
  },
];

function LandingPage() {
  return (
        <div className="min-h-screen overflow-hidden bg-white text-slate-950">
            <header className="relative z-10 border-b border-slate-200/80 bg-white">
        <div
          className="mx-auto flex min-h-[4.5rem] max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8"
        >
          <Link
            aria-label="StockFlow landing page"
            className="flex shrink-0 items-center gap-2 rounded-lg"
            to="/welcome"
          >
            <span
              className="flex size-8 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm shadow-indigo-600/20 sm:size-9"
            >
              S
            </span>
                        <span className="text-base font-semibold tracking-tight sm:text-lg">
              StockFlow
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-8 md:flex"
          >
            <a
              className="text-sm font-medium text-slate-600 transition hover:text-indigo-700"
              href="#features"
            >
              Features
            </a>
            <a
              className="text-sm font-medium text-slate-600 transition hover:text-indigo-700"
              href="#how-it-helps"
            >
              Why StockFlow
            </a>
          </nav>

                    <div className="flex shrink-0 items-center gap-2">
            <Link
              className="rounded-lg px-2 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:px-3"
              to="/login"
            >
              Sign in
            </Link>
            {!demoMode && (
              <Link
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-indigo-600 px-2.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:px-4 sm:text-sm"
                to="/register"
              >
                Get started
              </Link>
            )}
          </div>
        </div>
      </header>

            <main>
        <section
          aria-labelledby="hero-title"
          className="relative isolate overflow-hidden bg-slate-950 text-white"
        >
                    <div aria-hidden="true" className="absolute inset-0 -z-10">
            <div
              className="absolute -top-48 right-[-8rem] size-[34rem] rounded-full bg-indigo-500/20 blur-3xl"
            />
            <div
              className="absolute -bottom-64 left-[-8rem] size-[34rem] rounded-full bg-blue-500/15 blur-3xl"
            />
            <div
              className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.08)_1px,transparent_0)] bg-[size:28px_28px] opacity-40"
            />
          </div>

          <div
            className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.85fr)] lg:gap-16 lg:py-32"
          >
                        <div className="max-w-2xl">
              <p
                className="inline-flex items-center gap-2 rounded-full border border-indigo-300/25 bg-indigo-300/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-indigo-200"
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-indigo-300"
                />
                INVENTORY, IN CONTROL
              </p>
              <h1
                className="mt-7 text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl lg:text-6xl"
                id="hero-title"
              >
                A clearer way to
                                <span className="block text-indigo-300">
                  run your business.
                </span>
              </h1>
              <p
                className="mt-6 max-w-xl text-base leading-8 text-slate-300 sm:text-lg"
              >
                Keep products, stock, and sales connected in one practical
                workspace. Know what you have, follow what changes, and make
                your next decision with confidence.
              </p>
                            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                {!demoMode && (
                  <Link
                    className="inline-flex min-h-12 items-center justify-center rounded-xl bg-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:bg-indigo-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    to="/register"
                  >
                    Create your account{" "}
                                        <span aria-hidden="true" className="ml-2">
                      →
                    </span>
                  </Link>
                )}
                <Link
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  to="/login"
                >
                  Sign in to StockFlow
                </Link>
              </div>
                            <p className="mt-5 text-xs leading-5 text-slate-400">
                A focused workspace for products, inventory, checkout, and sales
                reporting.
              </p>
            </div>

            <div
              aria-label="Illustration of the StockFlow workspace"
              className="relative mx-auto w-full max-w-lg"
              role="img"
            >
              <div
                aria-hidden="true"
                className="absolute -inset-5 rounded-[2rem] bg-indigo-400/10 blur-2xl"
              />
              <div
                className="relative rounded-2xl border border-white/15 bg-white p-3 shadow-2xl shadow-black/30 sm:p-4"
              >
                <div
                  className="flex items-center justify-between border-b border-slate-100 px-2 pb-4"
                >
                                    <div className="flex items-center gap-2">
                    <span
                      className="flex size-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white"
                    >
                      S
                    </span>
                                        <span className="text-sm font-semibold text-slate-900">
                      Your workspace
                    </span>
                  </div>
                  <span
                    className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700"
                  >
                    Connected view
                  </span>
                </div>
                                <div className="grid grid-cols-2 gap-3 py-4">
                  {workspaceAreas.map((item) => (
                    <div
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4"
                      key={item.label}
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-8 items-center justify-center rounded-lg bg-indigo-50 text-base text-indigo-700"
                      >
                        {item.icon}
                      </span>
                      <p
                        className="mt-4 text-[9px] font-bold tracking-[0.12em] text-slate-400"
                      >
                        {item.label}
                      </p>
                                            <p className="mt-1 text-sm font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p
                        className="mt-1 text-[10px] leading-4 text-slate-500 sm:text-xs"
                      >
                        {item.note}
                      </p>
                    </div>
                  ))}
                </div>
                                <div className="rounded-xl bg-slate-950 px-4 py-3 text-white">
                  <p
                    className="text-[10px] font-semibold tracking-[0.12em] text-indigo-200"
                  >
                    ONE CONNECTED WORKSPACE
                  </p>
                                    <p className="mt-1 text-xs text-slate-300">
                    From product details to stock movements and completed
                    sales.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="features-title"
          className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24"
          id="features"
        >
                    <div className="max-w-2xl">
                        <p className="text-xs font-bold tracking-[0.18em] text-indigo-700">
              THE ESSENTIALS, CONNECTED
            </p>
            <h2
              className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl"
              id="features-title"
            >
              Everything you need to stay in control.
            </h2>
                        <p className="mt-4 text-base leading-7 text-slate-600">
              The everyday tools to keep your catalogue accurate, your stock
              visible, and your sales moving.
            </p>
          </div>

                    <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/60"
                key={feature.number}
              >
                                <div className="flex items-center justify-between">
                  <span
                    aria-hidden="true"
                    className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-xl font-semibold text-indigo-700"
                  >
                    {feature.icon}
                  </span>
                  <span
                    className="text-xs font-semibold tracking-widest text-slate-300"
                  >
                    {feature.number}
                  </span>
                </div>
                <h3
                  className="mt-7 text-lg font-semibold tracking-tight text-slate-950"
                >
                  {feature.title}
                </h3>
                                <p className="mt-3 text-sm leading-6 text-slate-600">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="why-title"
          className="bg-slate-50"
          id="how-it-helps"
        >
          <div
            className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-[0.8fr_1.2fr] md:items-center"
          >
                        <div>
              <p
                className="text-xs font-bold tracking-[0.18em] text-indigo-700"
              >
                LESS GUESSWORK
              </p>
              <h2
                className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl"
                id="why-title"
              >
                See the details. Understand the whole.
              </h2>
            </div>
                        <p className="max-w-2xl text-base leading-8 text-slate-600">
              StockFlow brings the day-to-day pieces of running a shop into a
              single place. Follow stock movement history, review completed
              sales, and use your overview and reports to make informed
              decisions without jumping between disconnected tools.
            </p>
          </div>
        </section>

                <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <div
            className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-indigo-600 px-6 py-10 text-white sm:px-10 md:flex-row md:items-center md:px-12"
          >
                        <div className="max-w-xl">
                            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Bring your business into focus.
              </h2>
              <p
                className="mt-3 text-sm leading-6 text-indigo-100 sm:text-base"
              >
                Sign in to your workspace and keep your products, stock, and
                sales moving together.
              </p>
            </div>
            <Link
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-white px-6 py-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              to="/login"
            >
              Open StockFlow{" "}
                            <span aria-hidden="true" className="ml-2">
                →
              </span>
            </Link>
          </div>
        </section>
      </main>

            <footer className="border-t border-slate-200 bg-white">
        <div
          className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between"
        >
          <Link
            aria-label="StockFlow landing page"
            className="flex items-center gap-2.5"
            to="/welcome"
          >
            <span
              className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white"
            >
              S
            </span>
                        <span className="font-semibold tracking-tight text-slate-900">
              StockFlow
            </span>
          </Link>
                    <p className="text-xs leading-5 text-slate-500">
            Clear stock records. Confident decisions.
          </p>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500"
          >
                        <a className="transition hover:text-indigo-700" href="#features">
              Features
            </a>
                        <Link className="transition hover:text-indigo-700" to="/login">
              Sign in
            </Link>
            {!demoMode && (
                            <Link className="transition hover:text-indigo-700" to="/register">
                Create account
              </Link>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
