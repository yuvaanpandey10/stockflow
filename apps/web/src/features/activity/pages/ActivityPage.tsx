import { useState } from "react";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { activityApi, type ActivityItem } from "../../../lib/activity-api";
import { useApiQuery } from "../../../lib/useApiQuery";
import { apiQueryKeys } from "../../../lib/api-query-keys";

type Filter = "all" | "sales" | "inventory";

function filterButtonClass(active: boolean) {
  return [
    "min-h-11 rounded-lg px-3 text-xs font-semibold capitalize transition",
    active ? "bg-brand text-on-brand shadow-sm" : "text-fg-muted hover:text-fg",
  ].join(" ");
}

function activityIconClass(kind: ActivityItem["kind"]) {
  return [
    "mt-1 flex size-9 shrink-0 items-center justify-center rounded-xl text-sm",
    kind === "sale"
      ? "bg-success-soft text-success-text"
      : "bg-brand-soft text-link",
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
  const [filter, setFilter] = useState<Filter>("all");
  const query = useApiQuery<ActivityItem[]>(
    activeOrganization
      ? apiQueryKeys.activity(activeOrganization.id)
      : "activity:none",
    () => activityApi.list(activeOrganization!.id),
    { enabled: Boolean(activeOrganization), staleTime: 15_000 },
  );
  const items = query.data ?? [];
  const loading = query.loading;
  const error = query.error;
  const refresh = query.refetch;

  const visibleItems = items.filter(
    (item) =>
      filter === "all" ||
      (filter === "sales" ? item.kind === "sale" : item.kind === "inventory"),
  );

  return (
    <div className="min-w-0 space-y-7">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-link">SHOP HISTORY</p>
          <h1 className="mt-2 text-fg sf-page-title">Activity log</h1>
          <p className="mt-2 text-sm leading-6 text-fg-muted">
            Recent sales and inventory changes across{" "}
            {activeOrganization?.name ?? "your shop"}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh().catch(() => undefined)}
          disabled={loading}
          className="min-h-11 rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-fg-muted hover:bg-surface disabled:opacity-50"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-fg sf-section-title">Recent activity</h2>
            <p className="mt-1 text-xs text-fg-muted">
              Latest 100 recorded events, newest first.
            </p>
          </div>
          <div
            className="flex gap-1 rounded-xl bg-surface p-1"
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
            className="mt-5 rounded-lg border border-danger-text bg-danger-soft px-4 py-3 text-sm text-danger-text"
          >
            {error}
          </p>
        )}
        {loading && !items.length ? (
          <p className="py-12 text-center text-sm text-fg-muted">
            Loading activity…
          </p>
        ) : visibleItems.length === 0 ? (
          <p className="py-12 text-center text-sm text-fg-muted">
            No activity recorded for this filter yet.
          </p>
        ) : (
          <ol className="mt-5 divide-y divide-line">
            {visibleItems.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap gap-3 py-4 first:pt-2"
              >
                <span
                  aria-hidden="true"
                  className={activityIconClass(item.kind)}
                >
                  {item.kind === "sale" ? "↗" : "▤"}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-start">
                    <p className="text-sm font-semibold text-fg">
                      {item.action}
                    </p>
                    <time
                      className="shrink-0 text-xs text-fg-muted"
                      dateTime={item.createdAt}
                    >
                      {new Date(item.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <p className="mt-1 text-sm text-fg-muted">
                    {item.description}
                  </p>
                  <p className="mt-2 text-xs text-fg-muted">By {item.actor}</p>
                </div>
                {item.amountMinor !== undefined && item.currencyCode && (
                  <p
                    className="w-full pl-12 text-sm font-semibold tabular-nums text-fg sm:w-auto sm:pl-0"
                  >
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
