import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useAuth } from "../../../auth/AuthProvider";
import { authApi } from "../../../lib/auth-api";
import { firebaseAuthApi, getFirebaseAuth } from "../../../lib/firebase";

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const returnTo = searchParams.get("returnTo");
  const safeReturnTo =
    returnTo?.startsWith("/") &&
    !returnTo.startsWith("//") &&
    !returnTo.includes("\\")
      ? returnTo
      : "/dashboard";
  const { refreshSession } = useAuth();
  const [message, setMessage] = useState(
    "Checking your email verification status…",
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const auth = getFirebaseAuth();
        await auth.authStateReady();
        const user = auth.currentUser;
        if (user) {
          await user.reload();
          if (user.emailVerified) {
            await firebaseAuthApi.exchangeSession();
            await authApi.me();
            await refreshSession();
            if (active) {
              setMessage(
                "Your email is verified. You’re signed in to StockFlow.",
              );
              window.setTimeout(
                () => window.location.assign(safeReturnTo),
                900,
              );
            }
            return;
          }
        }
        if (active)
          setMessage(
            "Open the verification email sent by Firebase. After verifying, return here or sign in to StockFlow.",
          );
      } catch (caught) {
        if (active)
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to confirm email verification.",
          );
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshSession, safeReturnTo]);

  async function resend() {
    setBusy(true);
    setError(null);
    try {
      await firebaseAuthApi.sendVerificationEmail();
      setMessage("A new verification email has been sent. Check your inbox.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to send a verification email.",
      );
    } finally {
      setBusy(false);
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
          Verification is required for{" "}
          <strong>{email || "your email address"}</strong>. Firebase must
          confirm your email before you can sign in.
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
        <button
          type="button"
          disabled={busy}
          onClick={() => void resend()}
          className="sf-btn sf-btn-secondary mt-5 flex min-h-12 w-full rounded-xl px-5 text-sm disabled:opacity-60"
        >
          {busy ? "Sending…" : "Resend verification email"}
        </button>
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
