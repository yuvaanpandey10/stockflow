import { useEffect, useState, type ReactNode } from "react";

type StateTone = "info" | "success" | "warning" | "error";

const wakeUpDescription =
  "StockFlow's API is hosted on a free plan and may sleep after inactivity. " +
  "Waking it can take up to a minute. Please keep this page open.";

const toneClasses: Record<StateTone, string> = {
  info: "border-blue-200 bg-blue-50 text-blue-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  error: "border-rose-200 bg-rose-50 text-rose-900",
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
      className="sf-page-loading flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-5 py-10 sm:py-14"
    >
      <div className="w-full max-w-3xl">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-indigo-600 text-sm font-bold text-white shadow-lg shadow-indigo-600/20">
            S
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight text-slate-900">
              StockFlow
            </p>
            <p className="text-xs text-slate-500">Your business, in view</p>
          </div>
          <span className="sf-loading-orbit ml-auto" aria-hidden="true">
            <span />
          </span>
        </div>
        <div className="sf-loading-panel rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/[0.04] sm:p-8">
          <div aria-live="polite" role="status">
            <h1 className="text-sm font-semibold text-indigo-700">
              {slowStart ? "Waking up StockFlow…" : title}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {slowStart ? wakeUpDescription : description}
            </p>
          </div>
          <div aria-hidden="true" className="mt-8 grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="rounded-2xl border border-slate-100 p-4"
              >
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
                className="flex items-center gap-3 rounded-xl bg-slate-50 p-3"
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
          <p className="mt-6 text-center text-xs text-slate-600">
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
    <section className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-6 py-12 text-center">
      <span
        aria-hidden="true"
        className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-white text-xl text-indigo-600 shadow-sm"
      >
        ✦
      </span>
      <h2 className="mt-4 text-base font-semibold text-slate-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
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
