import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
import { dashboardApi, type DashboardData } from "../lib/dashboard-api";
import { reportsApi, type ShopReport } from "../lib/reports-api";

function money(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

function OverviewPage() {
  const { activeOrganization } = useActiveOrganization();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 29 * 86400000)
    .toISOString()
    .slice(0, 10);
  const [startDate, setStartDate] = useState(monthAgo);
  const [endDate, setEndDate] = useState(today);
  const [report, setReport] = useState<ShopReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const refresh = useCallback(async () => {
    if (!activeOrganization) return;
    setLoading(true);
    setError(null);
    try {
      setData(await dashboardApi.get(activeOrganization.id));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load dashboard.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeOrganization]);

  useEffect(() => {
    setData(null);
    void refresh();
  }, [refresh]);

  const refreshReport = useCallback(async () => {
    if (!activeOrganization) return;
    setReportLoading(true);
    setReportError(null);
    try {
      setReport(
        await reportsApi.get(activeOrganization.id, startDate, endDate),
      );
    } catch (caught) {
      setReportError(
        caught instanceof Error ? caught.message : "Unable to load report.",
      );
    } finally {
      setReportLoading(false);
    }
  }, [activeOrganization, startDate, endDate]);

  useEffect(() => {
    setReport(null);
    void refreshReport();
  }, [refreshReport]);

  async function exportCsv() {
    if (!activeOrganization) return;
    setExporting(true);
    setReportError(null);
    try {
      const blob = await reportsApi.exportSales(
        activeOrganization.id,
        startDate,
        endDate,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `stockflow-sales-${startDate}-to-${endDate}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setReportError(
        caught instanceof Error ? caught.message : "Unable to export sales.",
      );
    } finally {
      setExporting(false);
    }
  }

  const currency = activeOrganization?.currencyCode ?? "USD";
  const salesTrend = data?.salesTrend ?? [];
  const summaryItems = [
    {
      label: "Active products",
      value: data?.summary.productCount.toLocaleString() ?? "—",
      note: "Products in this shop's catalogue",
    },
    {
      label: "Items running low",
      value: data?.summary.lowStockCount.toLocaleString() ?? "—",
      note: "At or below their reorder level",
      href: "/inventory",
    },
    {
      label: "Sales today",
      value: data ? money(data.summary.todaySalesMinor, currency) : "—",
      note: data
        ? `${data.summary.todaySaleCount} completed sales`
        : "Today's completed sales",
    },
  ];

  return (
    <div className="min-w-0 space-y-8">
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">
            YOUR BUSINESS, IN VIEW
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Business overview
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Live performance and inventory signals for{" "}
            {activeOrganization?.name ?? "your shop"}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="min-h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}

      <section
        aria-label="Business summary"
        className="grid gap-4 md:grid-cols-3"
      >
        {summaryItems.map((item) => (
          <article
            key={item.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-950/[0.02]"
          >
            <p className="text-sm font-medium text-slate-500">{item.label}</p>
            <p className="mt-5 text-3xl font-semibold tracking-tight text-slate-950">
              {loading && !data ? "…" : item.value}
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              {item.href ? (
                <Link
                  className="text-indigo-700 hover:underline"
                  to={item.href}
                >
                  {item.note}
                </Link>
              ) : (
                item.note
              )}
            </p>
          </article>
        ))}
      </section>

      <section
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        aria-label="Shop reports"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-semibold text-slate-950">Sales report</h2>
            <p className="mt-1 text-xs text-slate-500">
              Completed sales and inventory alerts for the selected UTC date
              range.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-medium text-slate-600">
              From
              <input
                aria-label="Report start date"
                type="date"
                value={startDate}
                max={endDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="mt-1 block min-h-10 rounded-lg border border-slate-200 px-2 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              To
              <input
                aria-label="Report end date"
                type="date"
                value={endDate}
                min={startDate}
                max={today}
                onChange={(event) => setEndDate(event.target.value)}
                className="mt-1 block min-h-10 rounded-lg border border-slate-200 px-2 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => void refreshReport()}
              disabled={reportLoading || !startDate || !endDate}
              className="min-h-10 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 disabled:opacity-50"
            >
              {reportLoading ? "Loading…" : "Apply"}
            </button>
            <button
              type="button"
              onClick={() => void exportCsv()}
              disabled={exporting || reportLoading || !report}
              className="min-h-10 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {exporting ? "Exporting…" : "Export CSV"}
            </button>
          </div>
        </div>
        {reportError && (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            {reportError}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Sales total</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">
              {report ? money(report.summary.salesMinor, currency) : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Completed sales</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">
              {report?.summary.saleCount.toLocaleString() ?? "—"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Average sale</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-950">
              {report ? money(report.summary.averageSaleMinor, currency) : "—"}
            </p>
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.8fr)]">
          <div>
            <h3 className="text-sm font-semibold text-slate-800">
              Daily sales
            </h3>
            {!report?.dailySales.length ? (
              <p className="py-6 text-sm text-slate-500">
                {reportLoading
                  ? "Loading report…"
                  : "No sales in this date range."}
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {report.dailySales.map((day) => (
                  <div
                    key={day.date}
                    className="grid grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-3 text-xs"
                  >
                    <span className="text-slate-500">{day.date}</span>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{
                          width: `${Math.max((day.totalMinor / Math.max(...report.dailySales.map((entry) => entry.totalMinor), 1)) * 100, day.totalMinor ? 2 : 0)}%`,
                        }}
                      />
                    </div>
                    <span className="w-24 text-right font-medium tabular-nums text-slate-700">
                      {money(day.totalMinor, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-800">
                Low-stock products
              </h3>
              <Link
                to="/inventory"
                className="text-xs font-semibold text-indigo-700 hover:underline"
              >
                View inventory
              </Link>
            </div>
            {!report?.lowStockProducts.length ? (
              <p className="py-6 text-sm text-slate-500">
                {reportLoading
                  ? "Loading inventory…"
                  : "No products are below their reorder level."}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {report.lowStockProducts.slice(0, 6).map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {product.name}
                      </p>
                      <p className="text-xs text-slate-600">
                        {product.sku ?? "No SKU"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-amber-700">
                      {product.onHandQuantity} / {product.reorderLevel}{" "}
                      {product.unit}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">
                Sales over the last 7 days
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Daily completed sales, using UTC calendar days.
              </p>
            </div>
            <Link
              className="text-xs font-semibold text-indigo-700 hover:underline"
              to="/sales"
            >
              View sales
            </Link>
          </div>
          {loading && !data ? (
            <p className="py-12 text-sm text-slate-500">Loading report…</p>
          ) : data?.salesTrend.every((day) => day.totalMinor === 0) ? (
            <p className="py-12 text-center text-sm text-slate-500">
              No sales recorded in this period.
            </p>
          ) : (
            <div
              className="mt-6 space-y-3"
              role="img"
              aria-label="Bar chart of daily sales totals for the last seven days"
            >
              {salesTrend.map((day) => {
                const maximum = Math.max(
                  ...salesTrend.map((entry) => entry.totalMinor),
                  1,
                );
                const width = Math.max(
                  (day.totalMinor / maximum) * 100,
                  day.totalMinor > 0 ? 2 : 0,
                );
                return (
                  <div
                    key={day.date}
                    className="grid grid-cols-[76px_minmax(0,1fr)_auto] items-center gap-3 text-xs"
                  >
                    <span className="text-slate-500">
                      {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(
                        undefined,
                        { weekday: "short", day: "numeric" },
                      )}
                    </span>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <span className="w-24 text-right font-medium tabular-nums text-slate-700">
                      {money(day.totalMinor, currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {data && (
            <div className="sr-only">
              <table className="w-px table-fixed">
                <caption>Daily sales totals for the last seven days</caption>
                <thead>
                  <tr>
                    <th scope="col">Date (UTC)</th>
                    <th scope="col">Completed sales</th>
                    <th scope="col">Sales total</th>
                  </tr>
                </thead>
                <tbody>
                  {salesTrend.map((day) => (
                    <tr key={day.date}>
                      <th scope="row">{day.date}</th>
                      <td>{day.saleCount}</td>
                      <td>{money(day.totalMinor, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold text-slate-950">Recent sales</h2>
            <Link
              className="text-xs font-semibold text-indigo-700 hover:underline"
              to="/sales"
            >
              All sales
            </Link>
          </div>
          {!data?.recentSales.length ? (
            <p className="py-10 text-sm text-slate-500">
              {loading ? "Loading sales…" : "No sales recorded yet."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.recentSales.map((sale) => (
                <li
                  key={sale.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {sale.createdByFirstName} {sale.createdByLastName}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {new Date(sale.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                    {money(sale.totalMinor, sale.currencyCode)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <p className="text-center text-xs text-slate-600">
        All figures are scoped to the selected shop. Sales totals reflect
        completed checkouts only.
      </p>
    </div>
  );
}

export default OverviewPage;
