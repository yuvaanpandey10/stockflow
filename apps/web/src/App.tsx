import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
} from "react-router";
import NotFoundPage from "./pages/NotFoundPage";
import OverviewPage from "./pages/OverviewPage";

function App() {
  return (
    <BrowserRouter>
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
            <p className="px-3 text-xs font-semibold tracking-[0.16em] text-slate-400 uppercase">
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
              <div
                aria-disabled="true"
                className="flex cursor-not-allowed items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-400"
              >
                <span className="flex items-center gap-3">
                  <span aria-hidden="true">▦</span>
                  Products
                </span>
                <span className="text-[10px] font-semibold tracking-wide uppercase">
                  Soon
                </span>
              </div>
              <div
                aria-disabled="true"
                className="flex cursor-not-allowed items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-400"
              >
                <span className="flex items-center gap-3">
                  <span aria-hidden="true">▤</span>
                  Inventory
                </span>
                <span className="text-[10px] font-semibold tracking-wide uppercase">
                  Soon
                </span>
              </div>
              <div
                aria-disabled="true"
                className="flex cursor-not-allowed items-center justify-between rounded-lg px-3 py-2.5 text-sm text-slate-400"
              >
                <span className="flex items-center gap-3">
                  <span aria-hidden="true">↗</span>
                  Sales
                </span>
                <span className="text-[10px] font-semibold tracking-wide uppercase">
                  Soon
                </span>
              </div>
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
            <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
              <div className="flex items-center gap-3 lg:hidden">
                <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                  S
                </span>
                <span className="font-semibold tracking-tight">StockFlow</span>
              </div>
              <div className="hidden lg:block">
                <p className="text-xs font-medium text-slate-400">
                  YOUR WORKSPACE
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  Overview
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 sm:inline-flex">
                  Preview environment
                </span>
                <span
                  aria-label="Workspace owner"
                  className="flex size-9 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700"
                  role="img"
                >
                  OW
                </span>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
            <Routes>
              <Route element={<OverviewPage />} path="/" />
              <Route element={<NotFoundPage />} path="*" />
            </Routes>
          </main>

          <footer className="border-t border-slate-200 bg-white px-5 py-5 text-center text-xs text-slate-400 sm:px-8">
            StockFlow · Inventory, in control
          </footer>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;
