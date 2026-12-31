import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { firebaseAuthApi } from "../../../lib/firebase";

export default function ResetPasswordPage() {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setCode(params.get("oobCode") ?? "");
    if (params.get("mode") !== "resetPassword" || !params.get("oobCode")) {
      setError("This reset link is missing or invalid. Request a new one.");
      return;
    }
    void firebaseAuthApi
      .verifyResetCode(params.get("oobCode")!)
      .then(setEmail)
      .catch((caught: unknown) =>
        setError(
          caught instanceof Error
            ? caught.message
            : "This reset link is invalid or expired.",
        ),
      );
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!code) {
      setError("This reset link is missing or invalid. Request a new one.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await firebaseAuthApi.confirmReset(code, password);
      setSuccess(
        "Your password has been reset. Sign in with your new password.",
      );
      window.setTimeout(() => window.location.assign("/login"), 1800);
    } catch (caught) {
      setError(
        caught instanceof Error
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
          Set a new password for {email || "your account"}. Use at least 12
          characters.
        </p>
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
            disabled={submitting || !code || Boolean(success) || Boolean(error)}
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
