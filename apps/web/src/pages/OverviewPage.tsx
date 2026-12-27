import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
import { dashboardApi, type DashboardData } from "../lib/dashboard-api";
import { useSSRData } from "../ssr/SSRDataContext";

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
  const [data, setData] = useState<DashboardData | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);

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
    if (!initialData) void refresh();
  }, [refresh, initialData]);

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
      value: data?.summary.lowStockCount.toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      }) ?? "—",
      note: "At or below reorder level",
      href: "/inventory",
    },
    {
      label: "Active products",
      value: data?.summary.productCount.toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      }) ?? "—",
      note: "Products in this shop's catalogue",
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
            Today's performance, inventory value and stock alerts for{" "}
            {activeOrganization?.name ?? "your shop"}.
          </p>
          {data && (
            <p className="mt-1 text-xs text-slate-500">
              Business day: {data.timezone}
            </p>
          )}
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
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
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

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">
                Sales over the last 7 days
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Daily completed sales in the shop's timezone.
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
                        "en-US",
                        { weekday: "short", day: "numeric", timeZone: "UTC" },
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
                      {new Date(sale.createdAt).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      })}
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

      <section className="grid gap-6 xl:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">Low-stock alerts</h2>
              <p className="mt-1 text-xs text-slate-500">
                Products at or below their reorder level.
              </p>
            </div>
            <Link
              className="text-xs font-semibold text-indigo-700 hover:underline"
              to="/inventory"
            >
              Manage stock
            </Link>
          </div>
          {!data?.lowStockProducts.length ? (
            <p className="py-10 text-sm text-slate-500">
              {loading
                ? "Checking stock…"
                : "No low-stock products. You're all caught up."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.lowStockProducts.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {product.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {product.sku ?? "No SKU"} · Reorder at{" "}
                      {product.reorderLevel} {product.unit}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold tabular-nums text-amber-800">
                    {product.onHandQuantity} {product.unit} left
                  </span>
                </li>
              ))}
            </ul>
          )}
          {data &&
            data.summary.lowStockCount > data.lowStockProducts.length && (
              <p className="mt-3 text-xs text-slate-500">
                Showing {data.lowStockProducts.length} of{" "}
                {data.summary.lowStockCount} low-stock products.
              </p>
            )}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-950">Recent activity</h2>
              <p className="mt-1 text-xs text-slate-500">
                Sales and inventory movements in this shop.
              </p>
            </div>
            <Link
              className="text-xs font-semibold text-indigo-700 hover:underline"
              to="/inventory"
            >
              Inventory history
            </Link>
          </div>
          {!data?.recentActivity.length ? (
            <p className="py-10 text-sm text-slate-500">
              {loading
                ? "Loading activity…"
                : "No inventory activity recorded yet."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.recentActivity.map((activity) => (
                <li
                  key={activity.id}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">
                      {activityLabel(activity.type)} · {activity.productName}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {activity.actorFirstName} {activity.actorLastName} ·{" "}
                      {new Date(activity.createdAt).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      })}
                    </p>
                    {activity.reason && (
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {activity.reason}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold tabular-nums ${activity.quantityDelta < 0 ? "text-slate-700" : "text-emerald-700"}`}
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

      <p className="text-center text-xs text-slate-600">
        All figures and activity are scoped to the selected shop. Stock value
        uses recorded cost prices; products without a cost price are excluded.
        Sales totals include completed checkouts only.
      </p>
    </div>
  );
}

export default OverviewPage;
