import { useState } from "react";
import {
  BrowserRouter,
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
import AuthPage from "./pages/AuthPage";
import NotFoundPage from "./pages/NotFoundPage";
import OverviewPage from "./pages/OverviewPage";
import OrganizationGate from "./components/OrganizationGate";
import ShopOnboardingPage from "./pages/ShopOnboardingPage";
import ProductPage from "./pages/ProductPage";
import InventoryPage from "./pages/InventoryPage";
import SalesPage from "./pages/SalesPage";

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
          : "Overview";
  const {
    organizations,
    activeOrganization,
    loading: organizationsLoading,
    error: organizationsError,
    selectOrganization,
  } = useActiveOrganization();
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-20 items-center px-7">
          <Link
            aria-label="StockFlow home"
            className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600"
            to="/"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
              S
            </span>
            <span className="text-lg font-semibold tracking-tight">
              StockFlow
            </span>
          </Link>
        </div>

        <div className="px-5 pt-7">
          <p className="px-3 text-xs font-semibold tracking-[0.16em] text-slate-600 uppercase">
            Workspace
          </p>
          <nav aria-label="Main navigation" className="mt-3 space-y-1">
            <NavLink
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
                ].join(" ")
              }
              end
              to="/"
            >
              <span aria-hidden="true" className="text-base">
                ◫
              </span>
              Overview
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
                ].join(" ")
              }
              to="/products"
            >
              <span aria-hidden="true" className="text-base">
                ▦
              </span>
              Products
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
                ].join(" ")
              }
              to="/inventory"
            >
              <span aria-hidden="true" className="text-base">
                ▤
              </span>
              Inventory
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
                ].join(" ")
              }
              to="/sales"
            >
              <span aria-hidden="true" className="text-base">
                ↗
              </span>
              Sales
            </NavLink>
          </nav>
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
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:flex-nowrap sm:gap-4 sm:px-8 sm:py-0">
            <div className="flex items-center gap-3 lg:hidden">
              <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                S
              </span>
              <span className="font-semibold tracking-tight">StockFlow</span>
            </div>
            <div className="hidden min-w-0 lg:block">
              <p className="text-xs font-medium text-slate-600">
                YOUR WORKSPACE
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {pageTitle}
              </p>
            </div>
            <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 sm:flex-nowrap sm:gap-3">
              {organizations.length > 0 && (
                <label className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-500">
                  <span className="hidden sm:inline">Shop</span>
                  <select
                    aria-label="Active shop"
                    className="min-h-9 min-w-0 max-w-32 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 outline-none focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500/20 sm:max-w-40"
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
                <span className="hidden text-xs text-slate-600 md:inline">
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
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700"
                role="img"
              >
                {`${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase()}
              </span>
              <button
                className="min-h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                type="button"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        </header>

        <nav
          aria-label="Mobile navigation"
          className="grid grid-cols-4 border-b border-slate-200 bg-white px-2 py-2 lg:hidden"
        >
          {[
            { label: "Overview", to: "/" },
            { label: "Products", to: "/products" },
            { label: "Inventory", to: "/inventory" },
            { label: "Sales", to: "/sales" },
          ].map((item) => (
            <NavLink
              key={item.to}
              end={item.to === "/"}
              to={item.to}
              className={({ isActive }) =>
                [
                  "flex min-h-11 items-center justify-center rounded-lg px-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600",
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
                ].join(" ")
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {logoutError && (
          <div
            aria-live="polite"
            className="border-b border-rose-200 bg-rose-50 px-5 py-3 text-center text-sm text-rose-800"
            role="alert"
          >
            {logoutError}
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
          {location.pathname === "/products" ? (
            <ProductPage />
          ) : location.pathname === "/inventory" ? (
            <InventoryPage />
          ) : location.pathname === "/sales" ? (
            <SalesPage />
          ) : (
            <OverviewPage />
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-5 py-5 text-center text-xs text-slate-600 sm:px-8">
          StockFlow · Inventory, in control
        </footer>
      </div>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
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
        path="/register"
      />
      <Route
        element={
          <ProtectedRoute>
            <OrganizationGate mode="dashboard">
              <DashboardLayout />
            </OrganizationGate>
          </ProtectedRoute>
        }
        path="/"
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
            <OrganizationGate mode="onboarding">
              <ShopOnboardingPage />
            </OrganizationGate>
          </ProtectedRoute>
        }
        path="/onboarding"
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ActiveOrganizationProvider>
          <AppRoutes />
        </ActiveOrganizationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
