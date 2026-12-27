import type { ReactNode } from "react";
import ServerRedirect from "./ServerRedirect";
import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";
import { PageLoading, StateMessage } from "./PageStates";

type OrganizationGateProps = {
  children: ReactNode;
  mode: "dashboard" | "onboarding";
};

function OrganizationGate({ children, mode }: OrganizationGateProps) {
  const {
    organizations,
    loading,
    error,
    refreshOrganizations,
  } = useActiveOrganization();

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
                onClick={() => void refreshOrganizations()}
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

  if (loading) {
    return (
      <PageLoading
        title="Finding your shop"
        description="Loading your workspace and access permissions."
      />
    );
  }

  const hasOrganization = organizations.length > 0;

  if (mode === "dashboard" && !hasOrganization) {
    return <ServerRedirect to="/onboarding" />;
  }

  if (mode === "onboarding" && hasOrganization) {
    return <ServerRedirect to="/dashboard" />;
  }

  return children;
}

export default OrganizationGate;
