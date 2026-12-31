import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import ServerRedirect from "./ServerRedirect";
import { useAuth } from "../auth/AuthProvider";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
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
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12"
      >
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

export function OrganizationRoleRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles: readonly ("owner" | "staff")[];
}) {
  const { activeOrganization, loading } = useActiveOrganization();

  if (loading) return <LoadingScreen />;

  if (!activeOrganization || !allowedRoles.includes(activeOrganization.role)) {
    return (
      <section className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12">
        <div className="w-full">
          <StateMessage
            title="You don’t have permission to open this section"
            description="Shop settings and team access are available to shop owners."
            tone="error"
            action={
              <Link className="sf-btn sf-btn-primary" to="/settings/profile">
                Return to profile settings
              </Link>
            }
          />
        </div>
      </section>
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
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12"
      >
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
