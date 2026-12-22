import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth } from "../auth/AuthProvider";

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
        <span className="size-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        Restoring your secure session…
      </div>
    </main>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status, authError, refreshSession } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <LoadingScreen />;
  }

  if (status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold text-rose-700">
            Connection problem
          </p>
          <h1 className="mt-2 text-xl font-semibold text-slate-950">
            We couldn't restore your session.
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            {authError}
          </p>
          <button
            className="mt-6 min-h-11 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            onClick={() => void refreshSession()}
            type="button"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return (
      <Navigate
        replace
        to="/login"
        state={{ from: location.pathname }}
      />
    );
  }

  return children;
}

export function GuestRoute({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === "loading" || status === "error") {
    return <LoadingScreen />;
  }

  if (status === "authenticated") {
    return <Navigate replace to="/" />;
  }

  return children;
}
