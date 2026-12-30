import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  StaticRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
} from "react-router";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import {
  ActiveOrganizationProvider,
  useActiveOrganization,
} from "./auth/ActiveOrganizationProvider";
import { GuestRoute, ProtectedRoute } from "./components/AuthStatus";
import AppErrorBoundary from "./components/AppErrorBoundary";
import ServerRedirect from "./components/ServerRedirect";
import AuthPage from "./pages/AuthPage";
import NotFoundPage from "./pages/NotFoundPage";
import OverviewPage from "./pages/OverviewPage";
import OrganizationGate from "./components/OrganizationGate";
import ShopOnboardingPage from "./pages/ShopOnboardingPage";
import ProductPage from "./pages/ProductPage";
import InventoryPage from "./pages/InventoryPage";
import SalesPage from "./pages/SalesPage";
import LandingPage from "./pages/LandingPage";
import PrivacyPolicyPage from "./pages/PrivacyPolicyPage";
import TermsPage from "./pages/TermsPage";
import ContactPage from "./pages/ContactPage";
import FeaturesPage from "./pages/FeaturesPage";
import AboutPage from "./pages/AboutPage";
import ReportsPage from "./pages/ReportsPage";
import SettingsPage from "./pages/SettingsPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import AcceptInvitationPage from "./pages/AcceptInvitationPage";
import { SSRDataProvider } from "./ssr/SSRDataContext";

const navigationItems = [
  { label: "Dashboard", to: "/dashboard", icon: "◫" },
  { label: "Products", to: "/products", icon: "▦" },
  { label: "Inventory", to: "/inventory", icon: "▤" },
  { label: "Sales", to: "/sales", icon: "↗" },
  { label: "Reports", to: "/reports", icon: "▥" },
  { label: "Settings", to: "/settings", icon: "⚙" },
];

function DashboardLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const pageTitle =
    location.pathname === "/products"
      ? "Products"
      : location.pathname === "/inventory"
        ? "Inventory"
        : location.pathname === "/sales"
          ? "Sales"
          : location.pathname === "/reports"
            ? "Reports"
            : location.pathname === "/settings"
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
              "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
              isActive
                ? "bg-indigo-50 text-indigo-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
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
    <div className="min-h-screen bg-slate-50 text-slate-950">
      {mobileMenuOpen && (
        <button
          aria-label="Close navigation menu"
          className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          type="button"
        />
      )}

      <aside
        id="dashboard-sidebar"
        aria-label={mobileMenuOpen ? "Mobile navigation menu" : "Sidebar"}
        role={mobileMenuOpen ? "dialog" : undefined}
        aria-modal={mobileMenuOpen || undefined}
        className={[
          "fixed inset-y-0 left-0 z-50 w-72 flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-200 lg:z-30 lg:flex lg:w-64 lg:translate-x-0 lg:shadow-none",
          mobileMenuOpen ? "flex translate-x-0" : "hidden -translate-x-full",
        ].join(" ")}
      >
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-slate-100 px-6">
          <Link
            aria-label="StockFlow home"
            className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
            onClick={() => setMobileMenuOpen(false)}
            to="/dashboard"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm shadow-indigo-600/20">
              S
            </span>
            <span className="text-lg font-semibold tracking-tight">
              StockFlow
            </span>
          </Link>
          <button
            aria-label="Close navigation menu"
            className="flex size-9 items-center justify-center rounded-lg text-xl text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-indigo-600 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            type="button"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <div className="px-5 pt-7">
          <p className="px-3 text-[11px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Workspace
          </p>
          {navigation}
        </div>

        <div className="mt-auto border-t border-slate-100 p-5">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-700">
              Built for small business
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Clear stock records. Confident decisions.
            </p>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex min-h-[4.5rem] max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                ref={mobileMenuTriggerRef}
                aria-controls="dashboard-sidebar"
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-lg text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 lg:hidden"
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
                <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                  S
                </span>
                <span className="font-semibold tracking-tight text-slate-950 max-[380px]:hidden">
                  StockFlow
                </span>
              </Link>
              <div className="hidden min-w-0 lg:block">
                <p className="text-xs font-medium tracking-wide text-slate-500">
                  YOUR WORKSPACE
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-slate-800">
                  {pageTitle}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
              {organizations.length > 0 && (
                <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-500">
                  <span className="hidden sm:inline">Shop</span>
                  <select
                    aria-label="Active shop"
                    className="min-h-10 min-w-0 max-w-32 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 outline-none transition focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500/20 sm:max-w-44"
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
                <span className="hidden text-xs text-slate-500 md:inline">
                  Loading shops…
                </span>
              )}
              {organizationsError && (
                <span
                  className="hidden max-w-40 truncate text-xs text-rose-600 md:inline"
                  role="status"
                >
                  Shop list unavailable
                </span>
              )}
              <span className="hidden max-w-48 truncate text-sm text-slate-600 sm:inline">
                {user?.firstName} {user?.lastName}
              </span>
              <span
                aria-label={`${user?.firstName ?? "Account"} profile`}
                className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 sm:flex"
                role="img"
              >
                {`${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase()}
              </span>
              <button
                className="min-h-9 shrink-0 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                type="button"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        </header>

        <div className="border-b border-slate-200/80 bg-white">
          <nav
            aria-label="Breadcrumb"
            className="mx-auto flex min-h-11 max-w-7xl items-center px-5 sm:px-8"
          >
            <ol className="flex min-w-0 items-center gap-2 text-xs">
              {location.pathname !== "/dashboard" && (
                <>
                  <li className="shrink-0">
                    <Link
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-md font-medium text-slate-500 transition hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                      to="/dashboard"
                    >
                      <span aria-hidden="true">⌂</span>
                      <span>Dashboard</span>
                    </Link>
                  </li>
                  <li aria-hidden="true" className="shrink-0 text-slate-300">
                    /
                  </li>
                </>
              )}
              <li
                aria-current="page"
                className="min-w-0 truncate rounded-md py-1 font-semibold text-slate-800"
              >
                {pageTitle}
              </li>
            </ol>
          </nav>
        </div>

        {logoutError && (
          <div
            aria-live="polite"
            className="border-b border-rose-200 bg-rose-50 px-5 py-3 text-center text-sm text-rose-800"
            role="alert"
          >
            {logoutError}
          </div>
        )}

        <main
          className="sf-workspace mx-auto min-w-0 w-full max-w-7xl flex-1 px-5 py-7 sm:px-8 sm:py-9"
          id="main-content"
          tabIndex={-1}
        >
          {!activeOrganization && location.pathname !== "/settings" ? (
            <section
              aria-labelledby="no-shop-title"
              className="flex flex-col gap-4 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
              role="status"
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-lg font-semibold text-indigo-700 shadow-sm"
                >
                  +
                </span>
                <div>
                  <p className="text-xs font-bold tracking-[0.14em] text-indigo-700">
                    SHOP SETUP
                  </p>
                  <h1
                    id="no-shop-title"
                    className="mt-1 text-lg font-semibold text-slate-950"
                  >
                    Your shop isn’t set up yet
                  </h1>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
                    Your StockFlow account is ready. Create a shop whenever
                    you’re ready to manage products, stock, and sales. You can
                    keep using your account settings without one.
                  </p>
                </div>
              </div>
              <Link
                className="sf-btn sf-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-5 text-sm font-semibold"
                to="/onboarding"
              >
                Create your shop
              </Link>
            </section>
          ) : location.pathname === "/products" ? (
            <ProductPage />
          ) : location.pathname === "/inventory" ? (
            <InventoryPage />
          ) : location.pathname === "/sales" ? (
            <SalesPage />
          ) : location.pathname === "/reports" ? (
            <ReportsPage />
          ) : location.pathname === "/settings" ? (
            <SettingsPage />
          ) : (
            <OverviewPage />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-5 py-5 text-xs text-slate-500 sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>StockFlow · Inventory, in control</span>
            <nav
              aria-label="Footer navigation"
              className="flex flex-wrap gap-x-5 gap-y-2"
            >
              <Link className="transition hover:text-indigo-700" to="/privacy">
                Privacy Policy
              </Link>
              <Link className="transition hover:text-indigo-700" to="/terms">
                Terms
              </Link>
              <Link className="transition hover:text-indigo-700" to="/contact">
                Contact
              </Link>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}

type ThemePreference = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "stockflow-theme";

function ThemeControl() {
  const [theme, setTheme] = useState<ThemePreference>("system");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {
      // The system theme remains active when storage is unavailable.
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      root.setAttribute(
        "data-theme",
        theme === "system" ? (media.matches ? "dark" : "light") : theme,
      );
    };

    applyTheme();
    if (theme === "system") {
      media.addEventListener("change", applyTheme);
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Theme still applies for this session when storage is unavailable.
    }

    return () => media.removeEventListener("change", applyTheme);
  }, [theme]);

  return (
    <label className="sf-theme-control">
      <span aria-hidden="true">◐</span>
      <span className="sr-only">Color theme</span>
      <select
        aria-label="Color theme"
        onChange={(event) => setTheme(event.target.value as ThemePreference)}
        value={theme}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}

function AppRoutes() {
  return (
    <>
      <aside aria-label="Display preferences">
        <ThemeControl />
      </aside>
      <a className="sf-skip-link" href="#main-content">
        Skip to main content
      </a>
      <Routes>
        <Route element={<LandingPage />} path="/" />
        <Route element={<FeaturesPage />} path="/features" />
        <Route element={<AboutPage />} path="/about" />
        <Route element={<PrivacyPolicyPage />} path="/privacy" />
        <Route element={<TermsPage />} path="/terms" />
        <Route element={<ContactPage />} path="/contact" />
        <Route element={<ServerRedirect to="/" />} path="/welcome" />
        <Route
          element={
            <GuestRoute>
              <AuthPage mode="login" />
            </GuestRoute>
          }
          path="/login"
        />
        <Route
          element={
            <GuestRoute>
              <AuthPage mode="register" />
            </GuestRoute>
          }
          path="/signup"
        />
        <Route element={<ServerRedirect to="/signup" />} path="/register" />
        <Route element={<ForgotPasswordPage />} path="/forgot-password" />
        <Route element={<ResetPasswordPage />} path="/reset-password" />
        <Route element={<VerifyEmailPage />} path="/verify-email" />
        <Route
          element={
            <ProtectedRoute>
              <AcceptInvitationPage />
            </ProtectedRoute>
          }
          path="/accept-invitation"
        />
        <Route
          element={
            <ProtectedRoute>
              <OrganizationGate mode="dashboard">
                <DashboardLayout />
              </OrganizationGate>
            </ProtectedRoute>
          }
          path="/dashboard"
        />
        <Route
          element={
            <ProtectedRoute>
              <OrganizationGate mode="dashboard">
                <DashboardLayout />
              </OrganizationGate>
            </ProtectedRoute>
          }
          path="/products"
        />
        <Route
          element={
            <ProtectedRoute>
              <OrganizationGate mode="dashboard">
                <DashboardLayout />
              </OrganizationGate>
            </ProtectedRoute>
          }
          path="/inventory"
        />
        <Route
          element={
            <ProtectedRoute>
              <OrganizationGate mode="dashboard">
                <DashboardLayout />
              </OrganizationGate>
            </ProtectedRoute>
          }
          path="/sales"
        />
        <Route
          element={
            <ProtectedRoute>
              <OrganizationGate mode="dashboard">
                <DashboardLayout />
              </OrganizationGate>
            </ProtectedRoute>
          }
          path="/reports"
        />
        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
          path="/settings"
        />
        <Route
          element={
            <ProtectedRoute>
              <OrganizationGate mode="onboarding">
                <ShopOnboardingPage />
              </OrganizationGate>
            </ProtectedRoute>
          }
          path="/onboarding"
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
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
            <AppRoutes />
          </AppErrorBoundary>
        </ActiveOrganizationProvider>
      </AuthProvider>
    </SSRDataProvider>
  );

  return url === undefined ? (
    <BrowserRouter>{content}</BrowserRouter>
  ) : (
    <StaticRouter location={url}>{content}</StaticRouter>
  );
}

export default App;
