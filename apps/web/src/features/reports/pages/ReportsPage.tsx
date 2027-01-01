import { useState } from "react";
import { Link } from "react-router";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { reportsApi, type ShopReport } from "../../../lib/reports-api";
import { useSSRData } from "../../../ssr/SSRDataContext";
import { useApiQuery } from "../../../lib/useApiQuery";
import { apiQueryKeys } from "../../../lib/api-query-keys";
import { SkeletonRows } from "../../../components/PageStates";

function money(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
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
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 29 * 86400000)
    .toISOString()
    .slice(0, 10);
  const [startDate, setStartDate] = useState(
    initialReport?.range.startDate ?? monthAgo,
  );
  const [endDate, setEndDate] = useState(initialReport?.range.endDate ?? today);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const currency = activeOrganization?.currencyCode ?? "USD";
  const query = useApiQuery<ShopReport>(
    activeOrganization
      ? apiQueryKeys.report(activeOrganization.id, startDate, endDate)
      : "report:none",
    () => reportsApi.get(activeOrganization!.id, startDate, endDate),
    {
      enabled: Boolean(activeOrganization && startDate && endDate),
      initialData: initialReport ?? undefined,
      staleTime: 30_000,
    },
  );
  const report = query.data ?? null;
  const loading = query.loading;
  const error = query.error ?? exportError;
  const refresh = query.refetch;

  async function exportCsv() {
    if (!activeOrganization || !report) return;
    setExporting(true);
    setExportError(null);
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
      setExportError(
        caught instanceof Error ? caught.message : "Unable to export sales.",
      );
    } finally {
      setExporting(false);
    }
  }

  async function exportPdf() {
    if (!activeOrganization || !report) return;
    setExportingPdf(true);
    setExportError(null);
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
      setExportError(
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
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-link">
          Business intelligence
        </p>
        <h1 className="mt-2 text-fg sf-page-title">Reports</h1>
        <p className="mt-3 text-sm text-fg-muted">
          Review completed sales and low-stock products for a selected date
          range.
        </p>
      </header>
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Quick range
          </span>
          {[7, 30, 90].map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setPreset(days)}
              className="min-h-11 rounded-full border border-line px-4 py-2 text-xs font-semibold text-fg-muted transition hover:border-brand hover:bg-brand-soft hover:text-link"
            >
              Last {days} days
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium text-fg-muted">
            From
            <input
              aria-label="Report start date"
              type="date"
              value={startDate}
              max={endDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 block min-h-[45px] rounded-lg border border-line bg-surface px-3 text-base text-fg"
            />
          </label>
          <label className="text-sm font-medium text-fg-muted">
            To
            <input
              aria-label="Report end date"
              type="date"
              value={endDate}
              min={startDate}
              max={today}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 block min-h-[45px] rounded-lg border border-line bg-surface px-3 text-base text-fg"
            />
          </label>
          <button
            type="button"
            onClick={() => void refresh().catch(() => undefined)}
            disabled={loading || !startDate || !endDate}
            className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold text-fg-muted disabled:opacity-50"
          >
            {loading ? "Loading…" : "Apply dates"}
          </button>
          <button
            type="button"
            onClick={() => void exportCsv()}
            disabled={exporting || loading || !report}
            className="min-h-11 rounded-lg bg-brand px-4 text-sm font-semibold text-on-brand disabled:opacity-50"
          >
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
          <button
            type="button"
            onClick={() => void exportPdf()}
            disabled={exportingPdf || exporting || loading || !report}
            className="min-h-11 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-fg-muted transition hover:bg-surface disabled:opacity-50"
          >
            {exportingPdf ? "Preparing PDF…" : "Export PDF"}
          </button>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger-text"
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
              report?.summary.saleCount.toLocaleString("en-US") ?? "—",
            ],
            [
              "Average sale",
              report ? money(report.summary.averageSaleMinor, currency) : "—",
            ],
          ].map(([label, value]) => (
            <article
              key={label}
              className="rounded-xl border border-line bg-gradient-to-br from-surface to-surface p-4"
            >
              <p className="text-xs text-fg-muted">{label}</p>
              <p className="mt-2 break-words text-xl font-semibold text-fg sm:text-2xl">
                {loading && !report ? "…" : value}
              </p>
            </article>
          ))}
        </div>
      </section>
      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
          <h2 className="text-fg sf-section-title">Daily sales</h2>
          {!report?.dailySales.length ? (
            loading ? (
              <SkeletonRows rows={4} />
            ) : (
              <p className="py-6 text-sm text-fg-muted">
                No sales in this date range.
              </p>
            )
          ) : (
            <ul className="mt-4 space-y-3">
              {report.dailySales.map((day) => (
                <li
                  key={day.date}
                  className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line pb-3 text-sm"
                >
                  <span className="text-fg-muted">
                    {day.date} · {day.saleCount} sales
                  </span>
                  <strong className="max-w-full break-all text-right tabular-nums">
                    {money(day.totalMinor, currency)}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </article>
        <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-fg sf-section-title">Low-stock products</h2>
            <Link
              to="/inventory"
              className="inline-flex min-h-11 items-center text-xs font-semibold text-link"
            >
              View inventory
            </Link>
          </div>
          {!report?.lowStockProducts.length ? (
            loading ? (
              <SkeletonRows rows={4} />
            ) : (
              <p className="py-6 text-sm text-fg-muted">
                No products are below their reorder level.
              </p>
            )
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {report.lowStockProducts.map((product) => (
                <li
                  key={product.id}
                  className="flex min-w-0 items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className="break-words text-sm font-medium text-fg"
                      title={product.name}
                    >
                      {product.name}
                    </p>
                    <p className="text-xs text-fg-muted">
                      {product.sku ?? "No SKU"}
                    </p>
                  </div>
                  <span className="max-w-[45%] shrink-0 break-words text-right text-xs font-semibold text-warning-text sm:max-w-none">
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
