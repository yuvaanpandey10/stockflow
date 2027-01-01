import { useEffect, useState, type ReactNode } from "react";

type StateTone = "info" | "success" | "warning" | "error";

const wakeUpDescription =
  "StockFlow's API is hosted on a free plan and may sleep after inactivity. " +
  "Waking it can take up to a minute. Please keep this page open.";

const toneClasses: Record<StateTone, string> = {
  info: "border-info-text bg-info-soft text-info-text",
  success: "border-success-text bg-success-soft text-success-text",
  warning: "border-warning-text bg-warning-soft text-warning-text",
  error: "border-danger-text bg-danger-soft text-danger-text",
};

export function PageLoading({
  title = "Preparing your workspace",
  description = "Getting everything ready for you.",
}: {
  title?: string;
  description?: string;
}) {
  const [slowStart, setSlowStart] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSlowStart(true), 6000);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      aria-busy="true"
      className="sf-page-loading flex min-h-dvh items-center justify-center bg-surface px-5 py-10 sm:py-14"
    >
      <div className="w-full max-w-3xl">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-brand text-sm font-bold text-on-brand shadow-lg shadow-brand/20">
            S
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight text-fg">
              StockFlow
            </p>
            <p className="text-xs text-fg">Your business, in view</p>
          </div>
          <span className="sf-loading-orbit ml-auto" aria-hidden="true">
            <span />
          </span>
        </div>
        <div className="sf-loading-panel rounded-3xl border border-line bg-surface p-6 shadow-xl shadow-fg-subtle/[0.04] sm:p-8">
          <div aria-live="polite" role="status">
            <h1 className="text-sm font-semibold text-fg">
              {slowStart ? "Waking up StockFlow…" : title}
            </h1>
            <p className="mt-1 text-sm text-fg">
              {slowStart ? wakeUpDescription : description}
            </p>
          </div>
          <div aria-hidden="true" className="mt-8 grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="rounded-2xl border border-line p-4">
                <div className="sf-skeleton h-3 w-2/3 rounded-full" />
                <div className="sf-skeleton mt-5 h-8 w-1/2 rounded-lg" />
                <div className="sf-skeleton mt-3 h-2.5 w-full rounded-full" />
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="mt-5 space-y-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-xl bg-surface p-3"
              >
                <span className="sf-skeleton size-9 shrink-0 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="sf-skeleton block h-3 w-2/5 rounded-full" />
                  <span className="sf-skeleton mt-2 block h-2.5 w-3/5 rounded-full" />
                </span>
                <span className="sf-skeleton h-3 w-16 rounded-full" />
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-fg">
            Securely connecting to your workspace · Your account and data remain
            protected
          </p>
        </div>
      </div>
    </main>
  );
}

export function StateMessage({
  title,
  description,
  tone = "info",
  action,
}: {
  title: string;
  description: string;
  tone?: StateTone;
  action?: ReactNode;
}) {
  return (
    <section
      className={`rounded-2xl border p-5 ${toneClasses[tone]}`}
      aria-live={tone === "error" || tone === "success" ? "polite" : undefined}
    >
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-1 text-sm leading-6 opacity-85">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </section>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-dashed border-line bg-surface/80 px-6 py-12 text-center">
      <span
        aria-hidden="true"
        className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-surface text-xl text-link shadow-sm"
      >
        ✦
      </span>
      <h2 className="mt-4 text-base font-semibold text-fg">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-fg-muted">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </section>
  );
}

export function SuccessState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <StateMessage
      title={title}
      description={description ?? "Your changes have been saved successfully."}
      tone="success"
    />
  );
}


export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="sf-skeleton-enter space-y-3 py-4"
      role="status"
    >
      <span className="sr-only">Loading content…</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="flex items-center gap-3 rounded-xl border border-line/70 bg-surface px-3 py-3"
        >
          <span className="sf-skeleton size-9 shrink-0 rounded-xl" />
          <span className="min-w-0 flex-1">
            <span
              className="sf-skeleton block h-3 rounded-full"
              style={{ width: index % 2 === 0 ? "48%" : "36%" }}
            />
            <span className="sf-skeleton mt-2 block h-2.5 w-3/5 rounded-full" />
          </span>
          <span className="sf-skeleton h-3 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ cards = 3 }: { cards?: number }) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="sf-skeleton-enter grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      role="status"
    >
      <span className="sr-only">Loading summary…</span>
      {Array.from({ length: cards }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="rounded-2xl border border-line bg-surface p-4"
        >
          <span className="sf-skeleton block h-3 w-2/5 rounded-full" />
          <span className="sf-skeleton mt-5 block h-8 w-1/2 rounded-lg" />
          <span className="sf-skeleton mt-3 block h-2.5 w-4/5 rounded-full" />
        </div>
      ))}
    </div>
  );
}
