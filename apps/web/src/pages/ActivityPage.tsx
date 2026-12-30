import { useCallback, useEffect, useState } from "react";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
import { activityApi, type ActivityItem } from "../lib/activity-api";

type Filter = "all" | "sales" | "inventory";

function filterButtonClass(active: boolean) {
  return [
    "min-h-9 rounded-lg px-3 text-xs font-semibold capitalize transition",
    active
      ? "bg-white text-indigo-700 shadow-sm"
      : "text-slate-600 hover:text-slate-950",
  ].join(" ");
}

function activityIconClass(kind: ActivityItem["kind"]) {
  return [
    "mt-1 flex size-9 shrink-0 items-center justify-center rounded-xl text-sm",
    kind === "sale"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-indigo-50 text-indigo-700",
  ].join(" ");
}

function formatMoney(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

function ActivityPage() {
  const { activeOrganization } = useActiveOrganization();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!activeOrganization) return;
    setLoading(true);
    setError(null);
    try {
      setItems(await activityApi.list(activeOrganization.id));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load activity.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeOrganization]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const visibleItems = items.filter(
    (item) =>
      filter === "all" ||
      (filter === "sales"
        ? item.kind === "sale"
        : item.kind === "inventory"),
  );

  return (
    <div className="min-w-0 space-y-7">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">SHOP HISTORY</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Activity log
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Recent sales and inventory changes across{" "}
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

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-950">Recent activity</h2>
            <p className="mt-1 text-xs text-slate-500">
              Latest 100 recorded events, newest first.
            </p>
          </div>
          <div
            className="flex gap-1 rounded-xl bg-slate-100 p-1"
            aria-label="Filter activity"
          >
            {(["all", "sales", "inventory"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={filterButtonClass(filter === value)}
              >
                {value}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {error}
          </p>
        )}
        {loading && !items.length ? (
          <p className="py-12 text-center text-sm text-slate-500">
            Loading activity…
          </p>
        ) : visibleItems.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            No activity recorded for this filter yet.
          </p>
        ) : (
          <ol className="mt-5 divide-y divide-slate-100">
            {visibleItems.map((item) => (
              <li key={item.id} className="flex gap-3 py-4 first:pt-2">
                <span
                  aria-hidden="true"
                  className={activityIconClass(item.kind)}
                >
                  {item.kind === "sale" ? "↗" : "▤"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-start">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.action}
                    </p>
                    <time
                      className="shrink-0 text-xs text-slate-500"
                      dateTime={item.createdAt}
                    >
                      {new Date(item.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {item.description}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    By {item.actor}
                  </p>
                </div>
                {item.amountMinor !== undefined && item.currencyCode && (
                  <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                    {formatMoney(item.amountMinor, item.currencyCode)}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

export default ActivityPage;
