import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { firebaseAuthApi } from "../../../lib/firebase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      await firebaseAuthApi.requestPasswordReset(email);
      setMessage(
        "If an account exists for that email, Firebase will send a secure password reset link.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to submit your request. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen items-center justify-center bg-surface px-4 py-10 text-fg"
    >
      <section
        aria-labelledby="forgot-title"
        className="w-full max-w-md rounded-3xl border border-line bg-surface p-7 shadow-xl shadow-fg-subtle/5 sm:p-10"
      >
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-on-brand">
            S
          </span>
          StockFlow
        </Link>
        <p className="mt-9 text-xs font-bold tracking-[0.18em] text-brand">
          ACCOUNT RECOVERY
        </p>
        <h1
          id="forgot-title"
          className="mt-3 text-3xl font-semibold tracking-tight"
        >
          Forgot your password?
        </h1>
        <p className="mt-3 text-sm leading-6 text-fg-muted">
          Enter your account email. If it exists, Firebase will send a secure
          reset link.
        </p>
        {error && (
          <p
            role="alert"
            className="mt-6 rounded-xl border border-danger-text bg-danger-soft px-4 py-3 text-sm text-danger-text"
          >
            {error}
          </p>
        )}
        {message && (
          <p
            role="status"
            className="mt-6 rounded-xl border border-success-text bg-success-soft px-4 py-3 text-sm leading-6 text-success-text"
          >
            {message}
          </p>
        )}
        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          <label className="block text-sm font-semibold text-fg-muted">
            Email address
            <input
              autoComplete="email"
              type="email"
              required
              maxLength={320}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              className="sf-input mt-2 min-h-12 rounded-xl px-4 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="sf-btn sf-btn-primary flex min-h-12 w-full rounded-xl px-5 text-sm disabled:opacity-60"
          >
            {submitting ? "Sending…" : "Send reset link"}
          </button>
        </form>
        <p className="mt-7 text-center text-sm text-fg-muted">
          <Link
            to="/login"
            className="font-semibold text-brand hover:text-brand"
          >
            Back to sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
