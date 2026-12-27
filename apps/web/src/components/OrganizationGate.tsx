import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import {
  OrganizationApiError,
  organizationApi,
  type Organization,
} from "../lib/organization-api";
import { PageLoading, StateMessage } from "./PageStates";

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
      <main className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12">
        <div className="w-full">
          <StateMessage
            title="Your workspace is unavailable"
            description={error}
            tone="error"
            action={
              <button
                className="sf-btn sf-btn-primary"
                onClick={() => setAttempt((value) => value + 1)}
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

  if (organizations === null) {
    return (
      <PageLoading
        title="Finding your shop"
        description="Loading your workspace and access permissions."
      />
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
