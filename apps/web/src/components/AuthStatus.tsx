import type { ReactNode } from "react";
import { useLocation } from "react-router";
import ServerRedirect from "./ServerRedirect";
import { useAuth } from "../auth/AuthProvider";
import { PageLoading, StateMessage } from "./PageStates";

function LoadingScreen() {
  return (
    <PageLoading
      title="Restoring your secure session"
      description="Checking your sign-in and preparing your workspace."
    />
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
      <main className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12">
        <div className="w-full">
          <StateMessage
            title="We couldn’t restore your session"
            description={authError ?? "Check your connection and try again."}
            tone="error"
            action={
              <button
                className="sf-btn sf-btn-primary"
                onClick={() => void refreshSession()}
                type="button"
              >
                Try again
              </button>
            }
          />
        </div>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return (
      <ServerRedirect
        to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`}
      />
    );
  }

  return children;
}

export function GuestRoute({ children }: { children: ReactNode }) {
  const { status, authError, refreshSession } = useAuth();

  if (status === "loading") {
    return <LoadingScreen />;
  }

  if (status === "error") {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12">
        <div className="w-full">
          <StateMessage
            title="Sign-in is temporarily unavailable"
            description={authError ?? "Check your connection and try again."}
            tone="error"
            action={
              <button
                className="sf-btn sf-btn-primary"
                onClick={() => void refreshSession()}
                type="button"
              >
                Try again
              </button>
            }
          />
        </div>
      </main>
    );
  }

  if (status === "authenticated") {
    return <ServerRedirect to="/dashboard" />;
  }

  return children;
}
