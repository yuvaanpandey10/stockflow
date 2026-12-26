import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import {
  OrganizationApiError,
  organizationApi,
  type Organization,
} from "../lib/organization-api";

type OrganizationGateProps = {
  children: ReactNode;
  mode: "dashboard" | "onboarding";
};

function OrganizationGate({ children, mode }: OrganizationGateProps) {
  const location = useLocation();
  const [organizations, setOrganizations] = useState<Organization[] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    setOrganizations(null);
    setError(null);

    organizationApi
      .list()
      .then((result) => {
        if (active) setOrganizations(result);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(
          caught instanceof OrganizationApiError
            ? caught.message
            : "Unable to load your shops. Please try again.",
        );
      });

    return () => {
      active = false;
    };
  }, [location.pathname, attempt]);

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold text-rose-700">
            Workspace unavailable
          </p>
          <h1 className="mt-2 text-xl font-semibold text-slate-950">
            We couldn’t load your shop details.
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">{error}</p>
          <button
            className="mt-6 min-h-11 rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            onClick={() => setAttempt((value) => value + 1)}
            type="button"
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  if (organizations === null) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
          <span className="size-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          Loading your workspace…
        </div>
      </main>
    );
  }

  const hasOrganization = organizations.length > 0;

  if (mode === "dashboard" && !hasOrganization) {
    return <Navigate replace to="/onboarding" />;
  }

  if (mode === "onboarding" && hasOrganization) {
    return <Navigate replace to="/dashboard" />;
  }

  return children;
}

export default OrganizationGate;
