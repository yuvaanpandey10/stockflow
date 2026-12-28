import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ApiError, authApi } from "../lib/auth-api";

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [message, setMessage] = useState(
    "Checking your verification link…",
  );
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get(
      "token",
    );

    if (window.location.hash) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }

    if (!token) {
      setMessage("Check your inbox for the verification email.");
      return;
    }

    void authApi
      .verifyEmail(token)
      .then(setMessage)
      .catch((caught: unknown) => {
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Unable to verify this email address.",
        );
        setMessage("");
      });
  }, []);

  async function resend() {
    if (!email) return;

    setResending(true);
    setError(null);
    try {
      setMessage(await authApi.resendVerification(email));
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to send a new verification email.",
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-950"
    >
      <section
        aria-labelledby="verify-title"
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-10"
      >
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            S
          </span>
          StockFlow
        </Link>
        <p className="mt-9 text-xs font-bold tracking-[0.18em] text-indigo-700">
          EMAIL VERIFICATION
        </p>
        <h1
          id="verify-title"
          className="mt-3 text-3xl font-semibold tracking-tight"
        >
          Verify your email
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          We sent a verification link
          {email ? (
            <>
              {" "}
              to <strong>{email}</strong>
            </>
          ) : (
            ""
          )}
          . You must verify this address before signing in or creating a shop.
        </p>
        {message && (
          <p
            role="status"
            className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            {message}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {error}
          </p>
        )}
        {email && (
          <button
            type="button"
            disabled={resending}
            onClick={() => void resend()}
            className="sf-btn sf-btn-secondary mt-5 flex min-h-12 w-full rounded-xl px-5 text-sm disabled:opacity-60"
          >
            {resending ? "Sending…" : "Resend verification email"}
          </button>
        )}
        <p className="mt-7 text-center text-sm text-slate-500">
          <Link
            to="/login"
            className="font-semibold text-indigo-700 hover:text-indigo-800"
          >
            Back to sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
