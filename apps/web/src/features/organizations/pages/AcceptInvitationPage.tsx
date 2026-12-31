import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { useActiveOrganization } from "../../../auth/ActiveOrganizationProvider";
import { authApi } from "../../../lib/auth-api";

function AcceptInvitationPage() {
  const location = useLocation();
  const { refreshOrganizations } = useActiveOrganization();
  const acceptanceRequest = useRef<ReturnType<
    typeof authApi.acceptInvitation
  > | null>(null);
  const [message, setMessage] = useState("Accepting your invitation…");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = new URLSearchParams(location.search).get("token") ?? "";
    if (!token) {
      setError("This invitation link is missing its token.");
      return;
    }

    let active = true;
    const request =
      acceptanceRequest.current ??
      (acceptanceRequest.current = authApi.acceptInvitation(token));

    void request
      .then(async (organization) => {
        if (!active) return;
        await refreshOrganizations();
        if (!active) return;

        try {
          window.localStorage.setItem(
            "stockflow.active-organization",
            organization.id,
          );
        } catch {
          // The active shop cookie below is sufficient for the next request.
        }

        document.cookie = `stockflow.active-organization=${encodeURIComponent(
          organization.id,
        )}; Path=/; Max-Age=31536000; SameSite=Lax${
          window.location.protocol === "https:" ? "; Secure" : ""
        }`;
        setMessage(
          `You’ve joined ${organization.name}. Redirecting to your shop…`,
        );
        try {
          window.localStorage.removeItem("stockflow.pending-return-to");
        } catch {
          // Clearing the optional redirect is best-effort.
        }
        window.location.replace("/dashboard");
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to accept this invitation.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [location.search, refreshOrganizations]);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12"
    >
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-indigo-50 text-xl text-indigo-700">
          S
        </span>
        <h1 className="mt-6 text-2xl font-semibold text-slate-950">
          Shop invitation
        </h1>
        {error ? (
          <>
            <p className="mt-3 text-sm leading-6 text-rose-700" role="alert">
              {error}
            </p>
            <Link
              className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white"
              to="/dashboard"
            >
              Go to StockFlow
            </Link>
          </>
        ) : (
          <p className="mt-3 text-sm leading-6 text-slate-600" role="status">
            {message}
          </p>
        )}
      </section>
    </main>
  );
}

export default AcceptInvitationPage;
