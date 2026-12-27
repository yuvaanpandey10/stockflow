import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
import { reportsApi, type ShopReport } from "../lib/reports-api";
import { useSSRData } from "../ssr/SSRDataContext";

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

function ReportsPage() {
  const { activeOrganization } = useActiveOrganization();
  const initialReport = useSSRData<ShopReport>("report");
  const skipInitialFetch = useRef(Boolean(initialReport));
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 29 * 86400000)
    .toISOString()
    .slice(0, 10);
  const [startDate, setStartDate] = useState(
    initialReport?.range.startDate ?? monthAgo,
  );
  const [endDate, setEndDate] = useState(
    initialReport?.range.endDate ?? today,
  );
  const [report, setReport] = useState<ShopReport | null>(initialReport);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const currency = activeOrganization?.currencyCode ?? "USD";

  const refresh = useCallback(async () => {
    if (!activeOrganization) return;
    setLoading(true);
    setError(null);
    try {
      setReport(
        await reportsApi.get(activeOrganization.id, startDate, endDate),
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load report.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeOrganization, startDate, endDate]);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }
    setReport(null);
    void refresh();
  }, [refresh]);

  async function exportCsv() {
    if (!activeOrganization || !report) return;
    setExporting(true);
    setError(null);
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
      setError(
        caught instanceof Error ? caught.message : "Unable to export sales.",
      );
    } finally {
      setExporting(false);
    }
  }

  async function exportPdf() {
    if (!activeOrganization || !report) return;
    setExportingPdf(true);
    setError(null);
    try {
      const blob = await reportsApi.exportPdf(
        activeOrganization.id,
        startDate,
        endDate,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `stockflow-report-${startDate}-to-${endDate}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to export PDF.",
      );
    } finally {
      setExportingPdf(false);
    }
  }

  function setPreset(days: number) {
    const end = new Date();
    const start = new Date(end);
    start.setUTCDate(start.getUTCDate() - (days - 1));
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
  }

  return (
    <div className="min-w-0 space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
          Business intelligence
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          Reports
        </h1>
        <p className="mt-3 text-sm text-slate-500">
          Review completed sales and low-stock products for a selected date
          range.
        </p>
      </header>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Quick range
          </span>
          {[7, 30, 90].map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setPreset(days)}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Last {days} days
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-slate-600">
            From
            <input
              aria-label="Report start date"
              type="date"
              value={startDate}
              max={endDate}
              onChange={(e) => setStartDate(e.target.value)}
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
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 block min-h-10 rounded-lg border border-slate-200 px-2 text-sm"
            />
          </label>
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading || !startDate || !endDate}
            className="min-h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            {loading ? "Loading…" : "Apply dates"}
          </button>
          <button
            type="button"
            onClick={() => void exportCsv()}
            disabled={exporting || loading || !report}
            className="min-h-10 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white disabled:opacity-50"
          >
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
          <button
            type="button"
            onClick={() => void exportPdf()}
            disabled={exportingPdf || exporting || loading || !report}
            className="min-h-10 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {exportingPdf ? "Preparing PDF…" : "Export PDF"}
          </button>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            {error}
          </p>
        )}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            [
              "Sales total",
              report ? money(report.summary.salesMinor, currency) : "—",
            ],
            [
              "Completed sales",
              report?.summary.saleCount.toLocaleString() ?? "—",
            ],
            [
              "Average sale",
              report ? money(report.summary.averageSaleMinor, currency) : "—",
            ],
          ].map(([label, value]) => (
            <article
              key={label}
              className="rounded-xl border border-slate-100 bg-gradient-to-br from-slate-50 to-white p-4"
            >
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-2 text-2xl font-semibold text-slate-950">
                {loading && !report ? "…" : value}
              </p>
            </article>
          ))}
        </div>
      </section>
      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-950">Daily sales</h2>
          {!report?.dailySales.length ? (
            <p className="py-6 text-sm text-slate-500">
              {loading ? "Loading report…" : "No sales in this date range."}
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {report.dailySales.map((day) => (
                <li
                  key={day.date}
                  className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-sm"
                >
                  <span className="text-slate-600">
                    {day.date} · {day.saleCount} sales
                  </span>
                  <strong className="tabular-nums">
                    {money(day.totalMinor, currency)}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-950">Low-stock products</h2>
            <Link
              to="/inventory"
              className="text-xs font-semibold text-indigo-700"
            >
              View inventory
            </Link>
          </div>
          {!report?.lowStockProducts.length ? (
            <p className="py-6 text-sm text-slate-500">
              {loading
                ? "Loading inventory…"
                : "No products are below their reorder level."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {report.lowStockProducts.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      {product.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {product.sku ?? "No SKU"}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-amber-700">
                    {product.onHandQuantity} / {product.reorderLevel}{" "}
                    {product.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>
    </div>
  );
}
export default ReportsPage;
