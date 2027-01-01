import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router";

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

function LandingPage({ themeSwitcher }: { themeSwitcher: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();

  const closeMenu = useCallback((restoreFocus = false) => {
    setMenuOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => hamburgerRef.current?.focus());
    }
  }, []);

  useEffect(() => {
    const breakpoint = window.matchMedia("(min-width: 768px)");
    const closeAtDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) closeMenu(false);
    };
    breakpoint.addEventListener("change", closeAtDesktop);
    return () => breakpoint.removeEventListener("change", closeAtDesktop);
  }, [closeMenu]);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const firstLink = menuRef.current?.querySelector<HTMLElement>("a");
    firstLink?.focus();

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen, closeMenu]);

  function handleHeaderKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!menuOpen || event.key !== "Tab") return;
    const focusable = headerRef.current?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const menuTransition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const };
  const menuItems = [
    { label: "Features", to: "/features" },
    { label: "About", to: "/about" },
    { label: "Sign in", to: "/login" },
  ];

  return (
    <div className="min-h-dvh bg-surface text-fg">
      <header
        ref={headerRef}
        onKeyDown={handleHeaderKeyDown}
        className="relative z-30 border-b border-line/80 bg-surface"
      >
        <div className="mx-auto flex min-h-[4.5rem] max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8">
          <Link
            aria-label="StockFlow landing page"
            className="flex shrink-0 items-center gap-2 rounded-lg"
            to="/"
          >
            <span className="flex size-8 items-center justify-center rounded-xl bg-brand text-sm font-bold text-on-brand shadow-sm shadow-brand/20 sm:size-9">
              S
            </span>
            <span className="text-sm font-semibold tracking-tight min-[380px]:text-base sm:text-lg">
              StockFlow
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-8 md:flex"
          >
            <Link
              className="text-sm font-medium text-fg-muted transition hover:text-link"
              to="/features"
            >
              Features
            </Link>
            <Link
              className="text-sm font-medium text-fg-muted transition hover:text-link"
              to="/about"
            >
              About
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {themeSwitcher}
            <div className="hidden items-center gap-2 md:flex">
              <Link
                className="inline-flex min-h-11 items-center justify-center rounded-lg px-3 py-2.5 text-sm font-semibold text-fg-muted transition hover:bg-surface"
                to="/login"
              >
                Sign in
              </Link>
              <Link
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                to="/signup"
              >
                Get started
              </Link>
            </div>
            <button
              ref={hamburgerRef}
              type="button"
              aria-label={
                menuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={() => {
                if (menuOpen) closeMenu(true);
                else setMenuOpen(true);
              }}
              className="inline-flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-fg-muted transition hover:bg-surface-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring md:hidden"
            >
              <span
                aria-hidden="true"
                className="relative flex h-4 w-5 flex-col justify-between"
              >
                <motion.span
                  className="h-0.5 w-5 origin-center rounded-full bg-current"
                  animate={
                    menuOpen ? { y: 7, rotate: 45 } : { y: 0, rotate: 0 }
                  }
                  transition={menuTransition}
                />
                <motion.span
                  className="h-0.5 w-5 rounded-full bg-current"
                  animate={{ opacity: menuOpen ? 0 : 1 }}
                  transition={menuTransition}
                />
                <motion.span
                  className="h-0.5 w-5 origin-center rounded-full bg-current"
                  animate={
                    menuOpen ? { y: -7, rotate: -45 } : { y: 0, rotate: 0 }
                  }
                  transition={menuTransition}
                />
              </span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              aria-hidden="true"
              onClick={() => closeMenu(true)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={menuTransition}
              className="fixed inset-0 z-20 cursor-default bg-overlay md:hidden"
            />
          )}
        </AnimatePresence>

        <motion.div
          ref={menuRef}
          id={menuId}
          aria-hidden={!menuOpen}
          inert={!menuOpen}
          initial={false}
          animate={menuOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }}
          transition={menuTransition}
          style={{ pointerEvents: menuOpen ? "auto" : "none" }}
          className="absolute left-0 right-0 top-full z-30 border-b border-line bg-surface-raised px-4 pb-4 pt-2 shadow-xl shadow-fg-subtle/20 md:hidden"
        >
          <nav className="flex flex-col" aria-label="Mobile navigation links">
            {menuItems.map((item, index) => (
              <motion.div
                key={item.to}
                initial={{ opacity: 0, y: -6 }}
                animate={
                  menuOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }
                }
                exit={{ opacity: 0, y: -6 }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : {
                        duration: 0.2,
                        delay: menuOpen ? index * 0.04 : 0,
                      }
                }
              >
                <Link
                  className="flex min-h-12 items-center rounded-lg px-3 text-sm font-medium text-fg-muted transition hover:bg-surface-muted hover:text-link focus-visible:outline-2 focus-visible:outline-focus-ring"
                  onClick={() => closeMenu(true)}
                  to={item.to}
                >
                  {item.label}
                </Link>
              </motion.div>
            ))}
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={menuOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: -6 }}
              exit={{ opacity: 0, y: -6 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 0.2, delay: menuOpen ? 0.12 : 0 }
              }
              className="mt-2 border-t border-line pt-3"
            >
              <Link
                className="flex min-h-12 w-full items-center justify-center rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                onClick={() => closeMenu(true)}
                to="/signup"
              >
                Get started
              </Link>
            </motion.div>
          </nav>
        </motion.div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section
          aria-labelledby="hero-title"
          className="relative isolate overflow-hidden bg-hero text-hero"
        >
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            <div className="absolute -top-48 right-[-8rem] size-[34rem] rounded-full bg-brand/20 blur-3xl" />
            <div className="absolute -bottom-64 left-[-8rem] size-[34rem] rounded-full bg-brand/15 blur-3xl" />
            <div className="absolute inset-0 sf-hero-dots bg-[size:28px_28px] opacity-40" />
          </div>

          <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.85fr)] lg:gap-16 lg:py-32">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-link">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-brand-soft"
                />
                INVENTORY, IN CONTROL
              </p>
              <h1
                className="mt-7 leading-[1.08] sf-public-hero"
                id="hero-title"
              >
                A clearer way to
                <span className="block text-link">run your business.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-8 text-fg-subtle sm:text-lg">
                Keep products, stock, and sales connected in one practical
                workspace. Know what you have, follow what changes, and make
                your next decision with confidence.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                {
                  <Link
                    className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-on-brand shadow-lg shadow-brand/30 transition hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line"
                    to="/signup"
                  >
                    Create your account{" "}
                    <span aria-hidden="true" className="ml-2">
                      →
                    </span>
                  </Link>
                }
                <Link
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-brand/30 bg-brand-soft px-6 py-3 text-sm font-semibold text-link transition hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line"
                  to="/login"
                >
                  Sign in to StockFlow
                </Link>
              </div>
              <p className="mt-5 text-xs leading-5 text-fg-subtle">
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
                className="absolute -inset-5 rounded-[2rem] bg-brand-soft/10 blur-2xl"
              />
              <div className="relative rounded-2xl border border-line/15 bg-surface p-3 shadow-2xl shadow-fg-subtle/30 sm:p-4">
                <div className="flex items-center justify-between border-b border-line px-2 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-brand text-xs font-bold text-on-brand">
                      S
                    </span>
                    <span className="text-sm font-semibold text-fg">
                      Your workspace
                    </span>
                  </div>
                  <span className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success-text">
                    Connected view
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 py-4">
                  {workspaceAreas.map((item) => (
                    <div
                      className="rounded-xl border border-line bg-surface p-3 sm:p-4"
                      key={item.label}
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-base text-link"
                      >
                        {item.icon}
                      </span>
                      <p className="mt-4 text-xs font-bold tracking-[0.12em] text-fg-subtle">
                        {item.label}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-fg">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs leading-4 text-fg-muted sm:text-xs">
                        {item.note}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-hero px-4 py-3 text-on-brand">
                  <p className="text-xs font-semibold tracking-[0.12em] text-link">
                    ONE CONNECTED WORKSPACE
                  </p>
                  <p className="mt-1 text-xs text-fg-subtle">
                    From product details to stock movements and completed sales.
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
            <p className="text-xs font-bold tracking-[0.18em] text-link">
              THE ESSENTIALS, CONNECTED
            </p>
            <h2 className="mt-4 text-fg sf-section-title" id="features-title">
              Everything you need to stay in control.
            </h2>
            <p className="mt-4 text-base leading-7 text-fg-muted">
              The everyday tools to keep your catalogue accurate, your stock
              visible, and your sales moving.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <article
                className="rounded-2xl border border-line bg-surface p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-fg-subtle/60"
                key={feature.number}
              >
                <div className="flex items-center justify-between">
                  <span
                    aria-hidden="true"
                    className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-xl font-semibold text-link"
                  >
                    {feature.icon}
                  </span>
                  <span className="text-xs font-semibold tracking-widest text-fg-muted">
                    {feature.number}
                  </span>
                </div>
                <h3 className="mt-7 text-fg sf-card-title">{feature.title}</h3>
                <p className="mt-3 text-sm leading-6 text-fg-muted">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="why-title"
          className="bg-surface"
          id="how-it-helps"
        >
          <div className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:px-8 sm:py-20 md:grid-cols-[0.8fr_1.2fr] md:items-center">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-link">
                LESS GUESSWORK
              </p>
              <h2 className="mt-4 text-fg sf-section-title" id="why-title">
                See the details. Understand the whole.
              </h2>
            </div>
            <p className="max-w-2xl text-base leading-8 text-fg-muted">
              StockFlow brings the day-to-day pieces of running a shop into a
              single place. Follow stock movement history, review completed
              sales, and use your overview and reports to make informed
              decisions without jumping between disconnected tools.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand px-6 py-10 text-on-brand sm:px-10 md:flex-row md:items-center md:px-12">
            <div className="max-w-xl">
              <h2 className="sf-section-title">
                Bring your business into focus.
              </h2>
              <p className="mt-3 text-sm leading-6 text-on-brand sm:text-base">
                Sign in to your workspace and keep your products, stock, and
                sales moving together.
              </p>
            </div>
            <Link
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-xl bg-surface px-6 py-3 text-sm font-semibold text-link transition hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line"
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

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-14">
          <div className="grid gap-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)] md:gap-12">
            <div className="max-w-sm">
              <Link
                aria-label="StockFlow landing page"
                className="inline-flex min-h-11 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
                to="/"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand text-base font-bold text-on-brand">
                  S
                </span>
                <span className="text-lg font-semibold tracking-tight text-fg">
                  StockFlow
                </span>
              </Link>
              <p className="mt-3 text-sm leading-6 text-fg-muted">
                Clear stock records. Confident decisions.
              </p>
            </div>
            <nav
              aria-label="Footer navigation"
              className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 sm:gap-x-8"
            >
              <div className="flex flex-col items-start">
                <h2 className="mb-2 text-sm font-semibold text-fg">Product</h2>
                <Link
                  className="inline-flex min-h-11 items-center rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  to="/features"
                >
                  Features
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  to="/about"
                >
                  About
                </Link>
              </div>
              <div className="flex flex-col items-start">
                <h2 className="mb-2 text-sm font-semibold text-fg">Account</h2>
                <Link
                  className="inline-flex min-h-11 items-center rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  to="/login"
                >
                  Sign in
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  to="/signup"
                >
                  Create account
                </Link>
              </div>
              <div className="col-span-2 flex flex-col items-start sm:col-span-1">
                <h2 className="mb-2 text-sm font-semibold text-fg">
                  Legal and support
                </h2>
                <Link
                  className="inline-flex min-h-11 items-center rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  to="/privacy"
                >
                  Privacy Policy
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  to="/terms"
                >
                  Terms
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center rounded-md pr-2 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                  to="/contact"
                >
                  Contact
                </Link>
              </div>
            </nav>
          </div>
          <div className="mt-9 border-t border-line pt-5">
            <p className="text-sm leading-5 text-fg-muted">
              © {new Date().getFullYear()} StockFlow. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
