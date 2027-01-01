import { useEffect, useState, type ReactNode } from "react";

type StateTone = "info" | "success" | "warning" | "error";

const wakeUpDescription =
  "StockFlow’s API is hosted on a free plan, so it may take a little longer to wake up after inactivity. Please keep this page open.";

const toneClasses: Record<StateTone, string> = {
  info: "border-info-text bg-info-soft text-info-text",
  success: "border-success-text bg-success-soft text-success-text",
  warning: "border-warning-text bg-warning-soft text-warning-text",
  error: "border-danger-text bg-danger-soft text-danger-text",
};

function RadialLoadingSpinner({
  size = 36,
  color = "currentColor",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <>
      <style>{`
        @keyframes sf-radial-spinner-fade {
          from { opacity: 1; }
          to { opacity: 0.1; }
        }
        .sf-radial-spinner-bar {
          animation: sf-radial-spinner-fade 1s steps(12, end) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .sf-radial-spinner-bar { animation: none; opacity: 0.65; }
        }
      `}</style>
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        style={{ color, flexShrink: 0 }}
      >
        {Array.from({ length: 12 }, (_, index) => (
          <rect
            key={index}
            className="sf-radial-spinner-bar"
            x="21.5"
            y="3"
            width="5"
            height="11"
            rx="2.5"
            fill="currentColor"
            transform={`rotate(${index * 30} 24 24)`}
            style={{ animationDelay: `${-(index / 12)}s` }}
          />
        ))}
      </svg>
    </>
  );
}

export function PageLoading({
  size = 36,
  color = "currentColor",
}: {
  title?: string;
  description?: string;
  size?: number;
  color?: string;
} = {}) {
  const shouldShowInitialSpinner =
    typeof window === "undefined" ||
    (!window.__STOCKFLOW_NAVIGATION_LOAD__ && !window.__STOCKFLOW_APP_READY__);
  const [showSpinner, setShowSpinner] = useState(false);
  const [showFreePlanNote, setShowFreePlanNote] = useState(false);
  const [showRetry, setShowRetry] = useState(false);

  useEffect(() => {
    if (!shouldShowInitialSpinner) return;

    const spinnerTimer = window.setTimeout(() => setShowSpinner(true), 350);
    const noticeTimer = window.setTimeout(
      () => setShowFreePlanNote(true),
      1800,
    );
    // Allow a free-tier server time to wake before offering a retry.
    const retryTimer = window.setTimeout(() => setShowRetry(true), 75000);

    return () => {
      window.clearTimeout(spinnerTimer);
      window.clearTimeout(noticeTimer);
      window.clearTimeout(retryTimer);
    };
  }, [shouldShowInitialSpinner]);

  if (!shouldShowInitialSpinner) return null;

  return (
    <section
      aria-busy="true"
      aria-live="polite"
      className="sf-page-loading flex min-h-dvh flex-col items-center justify-center gap-4 bg-surface px-5 py-10 text-center"
      role="status"
    >
      {showRetry ? (
        <div className="max-w-md space-y-3">
          <h1 className="text-base font-semibold tracking-tight text-fg">
            StockFlow is taking longer than expected.
          </h1>
          <p className="text-sm leading-6 text-fg-muted">
            The connection may have timed out. Please check your connection and
            try again.
          </p>
          <button
            className="sf-btn sf-btn-primary"
            onClick={() => window.location.reload()}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : showSpinner ? (
        <>
          <RadialLoadingSpinner size={size} color={color} />
          <div className="space-y-1">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              Loading StockFlow…
            </h1>
            <p className="text-sm text-fg-muted">Preparing your workspace.</p>
          </div>
          {showFreePlanNote && (
            <p className="max-w-md rounded-xl border border-info-text/20 bg-info-soft px-4 py-3 text-xs leading-5 text-info-text">
              {wakeUpDescription}
            </p>
          )}
        </>
      ) : (
        <span className="sr-only">Loading StockFlow…</span>
      )}
    </section>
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
    <div aria-busy="true" className="sf-skeleton-enter space-y-3 py-4">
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
      className="sf-skeleton-enter grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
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
