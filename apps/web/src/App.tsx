import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Suspense, useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  StaticRouter,
  Link,
  NavLink,
  Outlet,
  useLocation,
} from "react-router";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import {
  ActiveOrganizationProvider,
  useActiveOrganization,
} from "./auth/ActiveOrganizationProvider";
import AppErrorBoundary from "./components/AppErrorBoundary";
import OrganizationGate from "./components/OrganizationGate";
import NoShopWorkspace from "./components/NoShopWorkspace";
import { SSRDataProvider } from "./ssr/SSRDataContext";
import AppRoutes from "./app/AppRoutes";
import ThemeSwitcher, { ThemeProvider } from "./components/ThemeSwitcher";
import MotionPageTransition from "./components/MotionPageTransition";
import { PageLoading } from "./components/PageStates";

const navigationItems = [
  { label: "Dashboard", to: "/dashboard", icon: "◫" },
  { label: "Products", to: "/products", icon: "▦" },
  { label: "Inventory", to: "/inventory", icon: "▤" },
  { label: "Sales", to: "/sales", icon: "↗" },
  { label: "Reports", to: "/reports", icon: "▥" },
  { label: "Activity log", to: "/activity", icon: "◷" },
  { label: "Settings", to: "/settings", icon: "⚙" },
];

function DashboardLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const pageTitle = location.pathname.startsWith("/products/")
    ? "Product details"
    : location.pathname === "/products"
      ? "Products"
      : location.pathname === "/inventory"
        ? "Inventory"
        : location.pathname === "/sales"
          ? "Sales"
          : location.pathname === "/reports"
            ? "Reports"
            : location.pathname === "/activity"
              ? "Activity log"
              : location.pathname.startsWith("/settings")
                ? "Settings"
                : "Dashboard";
  const {
    organizations,
    activeOrganization,
    loading: organizationsLoading,
    error: organizationsError,
    selectOrganization,
  } = useActiveOrganization();
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const sidebar = document.getElementById("dashboard-sidebar");
    const getFocusable = () =>
      Array.from(
        sidebar?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), select:not([disabled])",
        ) ?? [],
      ).filter((element) => element.offsetParent !== null);

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    getFocusable()[0]?.focus();

    function handleMenuKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileMenuOpen(false);
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) return;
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

    document.addEventListener("keydown", handleMenuKeyDown);
    return () => {
      document.removeEventListener("keydown", handleMenuKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      mobileMenuTriggerRef.current?.focus();
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    setSigningOut(true);
    setLogoutError(null);

    try {
      await logout();
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Unable to sign out. Please try again.",
      );
    } finally {
      setSigningOut(false);
    }
  }

  const navigation = (
    <nav aria-label="Main navigation" className="mt-3 space-y-1">
      {navigationItems.map((item) => (
        <NavLink
          key={item.to}
          className={({ isActive }) =>
            [
              "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring",
              isActive
                ? "bg-brand text-on-brand"
                : "text-fg-muted hover:bg-surface hover:text-fg",
            ].join(" ")
          }
          end={item.to === "/dashboard"}
          onClick={() => setMobileMenuOpen(false)}
          to={item.to}
        >
          <span aria-hidden="true" className="w-5 text-center text-base">
            {item.icon}
          </span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-surface text-fg">
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.button
            aria-label="Close navigation menu"
            className="fixed inset-0 z-40 bg-overlay/40 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.14,
              ease: "easeOut",
            }}
            onClick={() => setMobileMenuOpen(false)}
            type="button"
          />
        )}
      </AnimatePresence>

      <aside
        id="dashboard-sidebar"
        aria-label={mobileMenuOpen ? "Mobile navigation menu" : "Sidebar"}
        role={mobileMenuOpen ? "dialog" : undefined}
        aria-modal={mobileMenuOpen || undefined}
        className={[
          "sf-mobile-drawer fixed inset-y-0 left-0 z-50 w-[min(18rem,calc(100vw-2rem))] flex-col border-r border-line bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl transition-transform duration-200 lg:z-30 lg:flex lg:w-64 lg:translate-x-0 lg:shadow-none",
          mobileMenuOpen ? "flex translate-x-0" : "hidden -translate-x-full",
        ].join(" ")}
      >
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-line px-6">
          <Link
            aria-label="StockFlow home"
            className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
            onClick={() => setMobileMenuOpen(false)}
            to="/dashboard"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-sm font-bold text-on-brand shadow-sm shadow-brand/20">
              S
            </span>
            <span className="text-lg font-semibold tracking-tight">
              StockFlow
            </span>
          </Link>
          <button
            aria-label="Close navigation menu"
            className="flex size-11 items-center justify-center rounded-lg text-xl text-fg-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-focus-ring lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            type="button"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="px-5 pt-7">
          <p className="px-3 text-xs font-semibold tracking-[0.16em] text-fg-muted uppercase">
            Workspace
          </p>
          {navigation}
        </div>

        <div className="mt-auto border-t border-line p-5">
          <div className="rounded-xl bg-surface p-4">
            <p className="text-xs font-semibold text-fg-muted">
              Built for small business
            </p>
            <p className="mt-1 text-xs leading-5 text-fg-muted">
              Clear stock records. Confident decisions.
            </p>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="mx-auto flex min-h-[4.5rem] max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                ref={mobileMenuTriggerRef}
                aria-controls="dashboard-sidebar"
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                className="flex size-11 min-h-[45px] min-w-[45px] shrink-0 items-center justify-center rounded-xl border border-line text-lg text-fg-muted transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring lg:hidden"
                onClick={() => setMobileMenuOpen((open) => !open)}
                type="button"
              >
                <span aria-hidden="true">{mobileMenuOpen ? "×" : "☰"}</span>
              </button>
              <Link
                aria-label="StockFlow home"
                className="flex items-center gap-2.5 rounded-lg lg:hidden"
                to="/dashboard"
              >
                <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-xs font-bold text-on-brand">
                  S
                </span>
                <span className="font-semibold tracking-tight text-fg max-[380px]:hidden">
                  StockFlow
                </span>
              </Link>
              <div className="hidden min-w-0 lg:block">
                <p className="text-xs font-medium tracking-wide text-fg-muted">
                  YOUR WORKSPACE
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-fg">
                  {pageTitle}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
              {organizations.length > 0 && (
                <label className="flex min-w-0 items-center gap-2 text-sm font-medium text-fg-muted">
                  <span className="hidden sm:inline">Shop</span>
                  <select
                    aria-label="Active shop"
                    className="min-h-11 min-w-0 max-w-32 max-[380px]:max-w-20 rounded-lg border border-line bg-surface px-2 text-xs font-semibold text-fg-muted outline-none transition focus-visible:border-focus-ring focus-visible:ring-2 focus-visible:ring-focus-ring/20 sm:max-w-44"
                    onChange={(event) => selectOrganization(event.target.value)}
                    value={activeOrganization?.id ?? ""}
                  >
                    {organizations.map((organization) => (
                      <option key={organization.id} value={organization.id}>
                        {organization.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {organizationsLoading && (
                <span className="hidden text-xs text-fg-muted md:inline">
                  Loading shops…
                </span>
              )}
              {organizationsError && (
                <span
                  className="hidden max-w-40 truncate text-xs text-danger-text md:inline"
                  role="status"
                >
                  Shop list unavailable
                </span>
              )}
              <ThemeSwitcher />
              <span className="hidden max-w-48 truncate text-sm text-fg-muted sm:inline">
                {user?.firstName} {user?.lastName}
              </span>
              <span
                aria-label={`${user?.firstName ?? "Account"} profile`}
                className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-link sm:flex"
                role="img"
              >
                {`${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase()}
              </span>
              <button
                className="min-h-11 shrink-0 rounded-lg border border-line px-3 max-[380px]:px-2 text-sm font-semibold text-fg-muted transition hover:border-line hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-60"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                type="button"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        </header>

        <div className="border-b border-line/80 bg-surface">
          <nav
            aria-label="Breadcrumb"
            className="mx-auto flex min-h-11 max-w-7xl items-center px-5 sm:px-8"
          >
            <ol className="flex min-w-0 items-center gap-2 text-xs">
              {location.pathname !== "/dashboard" && (
                <>
                  <li className="shrink-0">
                    <Link
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-md font-medium text-fg-muted transition hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                      to="/dashboard"
                    >
                      <span aria-hidden="true">⌂</span>
                      <span>Dashboard</span>
                    </Link>
                  </li>
                  <li aria-hidden="true" className="shrink-0 text-fg-subtle">
                    /
                  </li>
                </>
              )}
              <li
                aria-current="page"
                className="min-w-0 truncate rounded-md py-1 font-semibold text-fg"
              >
                {pageTitle}
              </li>
            </ol>
          </nav>
        </div>

        {logoutError && (
          <div
            aria-live="polite"
            className="border-b border-danger-text bg-danger-soft px-5 py-3 text-center text-sm text-danger-text"
            role="alert"
          >
            {logoutError}
          </div>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="sf-workspace mx-auto min-w-0 w-full max-w-7xl flex-1 px-5 py-7 sm:px-8 sm:py-9"
        >
          <MotionPageTransition animateOnMount>
            <Suspense
              fallback={
                <PageLoading
                  title="Loading page"
                  description="Preparing the next part of your workspace."
                />
              }
            >
              {!activeOrganization && location.pathname !== "/settings" ? (
                <NoShopWorkspace />
              ) : (
                <Outlet />
              )}
            </Suspense>
          </MotionPageTransition>
        </main>

        <footer className="border-t border-line bg-surface px-5 pt-7 pb-[calc(1.75rem+env(safe-area-inset-bottom))] text-fg-muted sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Link
              aria-label="StockFlow home"
              className="inline-flex min-h-11 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-ring"
              to="/dashboard"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-xs font-bold text-on-brand">
                S
              </span>
              <span className="text-lg font-semibold tracking-tight text-fg">
                StockFlow
              </span>
              <span className="text-sm text-fg-muted">
                Inventory, in control
              </span>
            </Link>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap items-center gap-x-4 gap-y-1"
            >
              <Link
                className="inline-flex min-h-11 items-center rounded-md pr-1 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                to="/privacy"
              >
                Privacy Policy
              </Link>
              <Link
                className="inline-flex min-h-11 items-center rounded-md pr-1 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                to="/terms"
              >
                Terms
              </Link>
              <Link
                className="inline-flex min-h-11 items-center rounded-md pr-1 text-sm text-fg-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                to="/contact"
              >
                Contact
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}

function DashboardRouteLayout() {
  return (
    <OrganizationGate mode="dashboard">
      <DashboardLayout />
    </OrganizationGate>
  );
}

export type AppBootstrap = {
  user: import("./lib/auth-api").AuthUser | null;
  authStatus: "authenticated" | "unauthenticated" | "error";
  authError: string | null;
  organizations: import("./lib/organization-api").Organization[];
  selectedOrganizationId: string | null;
  organizationLoadComplete: boolean;
  pageData?: Record<string, unknown>;
};

export type AppProps = {
  url?: string | undefined;
  bootstrap?: AppBootstrap | undefined;
};

function App({ url, bootstrap }: AppProps) {
  const content = (
    <ThemeProvider>
      <SSRDataProvider value={bootstrap?.pageData ?? {}}>
        <AuthProvider
          initialUser={bootstrap?.user ?? null}
          initialStatus={bootstrap?.authStatus ?? "loading"}
          initialError={bootstrap?.authError ?? null}
        >
          <ActiveOrganizationProvider
            initialOrganizations={bootstrap?.organizations ?? []}
            initialSelectedId={bootstrap?.selectedOrganizationId ?? null}
            initialLoadComplete={bootstrap?.organizationLoadComplete ?? false}
          >
            <AppErrorBoundary>
              <AppRoutes
                themeSwitcher={<ThemeSwitcher />}
                dashboardLayout={<DashboardLayout />}
                dashboardRouteLayout={<DashboardRouteLayout />}
              />
            </AppErrorBoundary>
          </ActiveOrganizationProvider>
        </AuthProvider>
      </SSRDataProvider>
    </ThemeProvider>
  );

  return url === undefined ? (
    <BrowserRouter>{content}</BrowserRouter>
  ) : (
    <StaticRouter location={url}>{content}</StaticRouter>
  );
}

export default App;
