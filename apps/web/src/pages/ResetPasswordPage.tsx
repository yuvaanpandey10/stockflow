import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError, authApi } from "../lib/auth-api";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [token] = useState(
    () => typeof window === "undefined"\n      ? ""\n      : (new URLSearchParams(window.location.hash.slice(1)).get("token") ?? ""),
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // The reset token is delivered in the URL fragment so it is not sent to
    // the web server in HTTP requests or Referer headers.
    const resetToken = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    setToken(resetToken);
    if (window.location.hash) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!token) {
      setError("This reset link is missing or invalid. Request a new one.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      setSuccess(await authApi.resetPassword(token, password));
      window.setTimeout(() => navigate("/login", { replace: true }), 1800);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Unable to reset your password. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-950"
    >
      <section
        aria-labelledby="reset-title"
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
          ACCOUNT RECOVERY
        </p>
        <h1
          id="reset-title"
          className="mt-3 text-3xl font-semibold tracking-tight"
        >
          Choose a new password
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          Use at least 12 characters. Your other active sessions will be signed
          out after the password changes.
        </p>
        {!token && (
          <p
            role="alert"
            className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            This reset link is missing or invalid. Request a new one.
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
        {success && (
          <p
            role="status"
            className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            {success}
          </p>
        )}
        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          <label className="block text-sm font-semibold text-slate-700">
            New password
            <input
              autoComplete="new-password"
              type="password"
              required
              minLength={12}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="sf-input mt-2 min-h-12 rounded-xl px-4 text-sm"
            />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Confirm new password
            <input
              autoComplete="new-password"
              type="password"
              required
              minLength={12}
              maxLength={128}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="sf-input mt-2 min-h-12 rounded-xl px-4 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={submitting || !token || Boolean(success)}
            className="sf-btn sf-btn-primary flex min-h-12 w-full rounded-xl px-5 text-sm disabled:opacity-60"
          >
            {submitting ? "Updating…" : "Reset password"}
          </button>
        </form>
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
