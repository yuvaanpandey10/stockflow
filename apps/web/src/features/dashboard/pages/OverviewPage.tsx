import { Link } from "react-router";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { dashboardApi, type DashboardData } from "../../../lib/dashboard-api";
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

function activityLabel(type: DashboardData["recentActivity"][number]["type"]) {
  switch (type) {
    case "opening_balance":
      return "Opening stock recorded";
    case "receipt":
      return "Stock received";
    case "stock_out":
      return "Stock issued";
    case "sale":
      return "Items sold";
    case "adjustment":
      return "Stock adjusted";
    case "sale_reversal":
      return "Sale stock restored";
  }
}

function OverviewPage() {
  const { activeOrganization } = useActiveOrganization();
  const initialData = useSSRData<DashboardData>("dashboard");
  const query = useApiQuery<DashboardData>(
    activeOrganization
      ? apiQueryKeys.dashboard(activeOrganization.id)
      : "dashboard:none",
    () => dashboardApi.get(activeOrganization!.id),
    {
      enabled: Boolean(activeOrganization),
      initialData: initialData ?? undefined,
    },
  );
  const data = query.data ?? null;
  const loading = query.loading;
  const error = query.error;
  const refresh = query.refetch;

  const currency =
    data?.currencyCode ?? activeOrganization?.currencyCode ?? "USD";
  const salesTrend = data?.salesTrend ?? [];
  const summaryItems = [
    {
      label: "Sales today",
      value: data ? money(data.summary.todaySalesMinor, currency) : "—",
      note: data
        ? `${data.summary.todaySaleCount} completed sales`
        : "Today's completed sales",
    },
    {
      label: "Stock value",
      value: data ? money(data.summary.stockValueMinor, currency) : "—",
      note: data
        ? data.summary.productsWithoutCost > 0
          ? `Recorded cost · ${data.summary.productsWithoutCost} stocked products missing cost`
          : "Based on recorded product cost"
        : "Current inventory at cost",
    },
    {
      label: "Low-stock products",
      value: data?.summary.lowStockCount.toLocaleString("en-US") ?? "—",
      note: "At or below reorder level",
      href: "/inventory",
    },
    {
      label: "Active products",
      value: data?.summary.productCount.toLocaleString("en-US") ?? "—",
      note: "Products in this shop's catalogue",
    },
  ];

  return (
    <div className="min-w-0 space-y-8">
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-link">
            YOUR BUSINESS, IN VIEW
          </p>
          <h1 className="mt-2 text-fg sf-page-title">Business overview</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-fg-muted sm:text-base">
            Today's performance, inventory value and stock alerts for{" "}
            {activeOrganization?.name ?? "your shop"}.
          </p>
          {data && (
            <p className="mt-1 text-xs text-fg-muted">
              Business day: {data.timezone}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void refresh().catch(() => undefined)}
          disabled={loading}
          className="min-h-12 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-fg-muted hover:bg-surface disabled:opacity-50"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-danger-text bg-danger-soft px-4 py-3 text-sm text-danger-text"
        >
          {error}
        </p>
      )}

      <section
        aria-label="Business summary"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {summaryItems.map((item) => (
          <article
            key={item.label}
            className="rounded-2xl border border-line bg-surface p-5 shadow-sm shadow-fg-subtle/[0.02]"
          >
            <p className="text-sm font-medium text-fg-muted">{item.label}</p>
            <p className="mt-5 break-words text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
              {loading && !data ? (
                <span
                  aria-label="Loading value"
                  className="sf-skeleton inline-block h-7 w-24 rounded-lg align-middle"
                />
              ) : (
                item.value
              )}
            </p>
            <p className="mt-2 text-xs leading-5 text-fg-muted">
              {item.href ? (
                <Link
                  className="inline-flex min-h-11 items-center text-link hover:underline"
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

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-fg sf-section-title">
                Sales over the last 7 days
              </h2>
              <p className="mt-1 text-xs text-fg-muted">
                Daily completed sales in the shop's timezone.
              </p>
            </div>
            <Link
              className="inline-flex min-h-11 items-center text-xs font-semibold text-link hover:underline"
              to="/sales"
            >
              View sales
            </Link>
          </div>
          {loading && !data ? (
            <SkeletonRows rows={5} />
          ) : data?.salesTrend.every((day) => day.totalMinor === 0) ? (
            <p className="py-12 text-center text-sm text-fg-muted">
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
                    className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-xs sm:grid-cols-[76px_minmax(0,1fr)_auto]"
                  >
                    <span className="min-w-0 text-fg-muted sm:whitespace-nowrap">
                      {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(
                        "en-US",
                        { weekday: "short", day: "numeric", timeZone: "UTC" },
                      )}
                    </span>
                    <div className="h-3 overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-link"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <span className="max-w-full text-right font-medium tabular-nums text-fg-muted sm:w-24">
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
                    <th scope="col">Date</th>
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

        <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-fg sf-section-title">Recent sales</h2>
            <Link
              className="inline-flex min-h-11 items-center text-xs font-semibold text-link hover:underline"
              to="/sales"
            >
              All sales
            </Link>
          </div>
          {!data?.recentSales.length ? (
            <p className="py-10 text-sm text-fg-muted">
              {loading ? "Loading sales…" : "No sales recorded yet."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {data.recentSales.map((sale) => (
                <li
                  key={sale.id}
                  className="flex min-w-0 flex-col items-start gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p
                      className="break-words text-sm font-medium text-fg"
                      title={`${sale.createdByFirstName} ${sale.createdByLastName}`}
                    >
                      {sale.createdByFirstName} {sale.createdByLastName}
                    </p>
                    <p className="mt-1 text-xs text-fg-muted">
                      {new Date(sale.createdAt).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      })}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-fg">
                    {money(sale.totalMinor, sale.currencyCode)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-fg sf-section-title">Low-stock alerts</h2>
              <p className="mt-1 text-xs text-fg-muted">
                Products at or below their reorder level.
              </p>
            </div>
            <Link
              className="inline-flex min-h-11 items-center text-xs font-semibold text-link hover:underline"
              to="/inventory"
            >
              Manage stock
            </Link>
          </div>
          {!data?.lowStockProducts.length ? (
            <p className="py-10 text-sm text-fg-muted">
              {loading
                ? "Checking stock…"
                : "No low-stock products. You're all caught up."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {data.lowStockProducts.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p
                      className="break-words text-sm font-medium text-fg"
                      title={product.name}
                    >
                      {product.name}
                    </p>
                    <p className="mt-1 text-xs text-fg-muted">
                      {product.sku ?? "No SKU"} · Reorder at{" "}
                      {product.reorderLevel} {product.unit}
                    </p>
                  </div>
                  <span className="max-w-[45%] shrink rounded-lg bg-warning-soft px-2 py-2 text-right text-xs font-semibold tabular-nums text-warning-text sm:max-w-none sm:px-3 sm:text-sm">
                    {product.onHandQuantity} {product.unit} left
                  </span>
                </li>
              ))}
            </ul>
          )}
          {data &&
            data.summary.lowStockCount > data.lowStockProducts.length && (
              <p className="mt-3 text-xs text-fg-muted">
                Showing {data.lowStockProducts.length} of{" "}
                {data.summary.lowStockCount} low-stock products.
              </p>
            )}
        </article>

        <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-fg sf-section-title">Recent activity</h2>
              <p className="mt-1 text-xs text-fg-muted">
                Sales and inventory movements in this shop.
              </p>
            </div>
            <Link
              className="inline-flex min-h-11 items-center text-xs font-semibold text-link hover:underline"
              to="/inventory"
            >
              Inventory history
            </Link>
          </div>
          {!data?.recentActivity.length ? (
            <p className="py-10 text-sm text-fg-muted">
              {loading
                ? "Loading activity…"
                : "No inventory activity recorded yet."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {data.recentActivity.map((activity) => (
                <li
                  key={activity.id}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p
                      className="break-words text-sm font-medium text-fg"
                      title={`${activityLabel(activity.type)} · ${activity.productName}`}
                    >
                      {activityLabel(activity.type)} · {activity.productName}
                    </p>
                    <p className="mt-1 text-xs text-fg-muted">
                      {activity.actorFirstName} {activity.actorLastName} ·{" "}
                      {new Date(activity.createdAt).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      })}
                    </p>
                    {activity.reason && (
                      <p
                        className="mt-1 break-words text-xs text-fg-muted"
                        title={activity.reason ?? undefined}
                      >
                        {activity.reason}
                      </p>
                    )}
                  </div>
                  <span
                    className={`max-w-[40%] shrink-0 break-words text-right text-sm font-semibold tabular-nums sm:max-w-none ${activity.quantityDelta < 0 ? "text-fg-muted" : "text-success-text"}`}
                  >
                    {activity.quantityDelta > 0 ? "+" : ""}
                    {activity.quantityDelta} {activity.productUnit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <p className="text-center text-xs text-fg-muted">
        All figures and activity are scoped to the selected shop. Stock value
        uses recorded cost prices; products without a cost price are excluded.
        Sales totals include completed checkouts only.
      </p>
    </div>
  );
}

export default OverviewPage;
