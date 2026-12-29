import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ApiError, authApi } from "../lib/auth-api";

const RESEND_COOLDOWN_SECONDS = 30;
const RESEND_STATE_PREFIX = "stockflow:verification-resend:";

type StoredResendState = {
  successfulResends: number;
  cooldownUntil: number;
};

function resendStorageKey(email: string): string {
  return `${RESEND_STATE_PREFIX}${email.trim().toLowerCase()}`;
}

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const [storedReturnTo, setStoredReturnTo] = useState<string | null>(null);
  const returnTo = searchParams.get("returnTo") ?? storedReturnTo;
  const signInPath =
    returnTo?.startsWith("/") &&
    !returnTo.startsWith("//") &&
    !returnTo.includes("\\")
      ? `/login?returnTo=${encodeURIComponent(returnTo)}`
      : "/login";
  const [message, setMessage] = useState("Checking your verification link…");
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [successfulResends, setSuccessfulResends] = useState(0);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(
        "stockflow.pending-return-to",
      );
      if (
        stored?.startsWith("/") &&
        !stored.startsWith("//") &&
        !stored.includes("\\")
      ) {
        setStoredReturnTo(stored);
      }
    } catch {
      // The invitation can be reopened from email if storage is unavailable.
    }
  }, []);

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
      setMessage(
        "Your account is waiting for email verification. If the link has not arrived, use the button below to request another one.",
      );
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

  useEffect(() => {
    if (!email) return;

    const key = resendStorageKey(email);
    let stored: StoredResendState = {
      successfulResends: 0,
      cooldownUntil: 0,
    };

    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (
          parsed &&
          typeof parsed === "object" &&
          "successfulResends" in parsed &&
          typeof parsed.successfulResends === "number" &&
          "cooldownUntil" in parsed &&
          typeof parsed.cooldownUntil === "number"
        ) {
          stored = {
            successfulResends: parsed.successfulResends,
            cooldownUntil: parsed.cooldownUntil,
          };
        }
      }
    } catch {
      // The resend control still works if browser storage is unavailable.
    }

    setSuccessfulResends(stored.successfulResends);
    setCooldownUntil(stored.cooldownUntil);
  }, [email]);

  useEffect(() => {
    const updateCountdown = () => {
      setSecondsRemaining(
        Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000)),
      );
    };
    updateCountdown();
    if (!cooldownUntil) return;
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownUntil]);

  async function resend() {
    if (!email || resending || secondsRemaining > 0) return;

    setResending(true);
    setError(null);
    try {
      setMessage(await authApi.resendVerification(email));
      const nextCount = successfulResends + 1;
      const cooldownUntil =
        nextCount >= 2 ? Date.now() + RESEND_COOLDOWN_SECONDS * 1000 : 0;
      const nextState: StoredResendState = {
        successfulResends: nextCount,
        cooldownUntil,
      };
      setSuccessfulResends(nextCount);
      setCooldownUntil(cooldownUntil);
      try {
        window.localStorage.setItem(
          resendStorageKey(email),
          JSON.stringify(nextState),
        );
      } catch {
        // The server-side request limiter remains in place without storage.
      }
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
          Verification is required for{" "}
          <strong>{email || "your email address"}</strong>. Verify it before
          signing in or creating a shop.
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
          <>
            <button
              type="button"
              disabled={resending || secondsRemaining > 0}
              onClick={() => void resend()}
              className="sf-btn sf-btn-secondary mt-5 flex min-h-12 w-full rounded-xl px-5 text-sm disabled:opacity-60"
            >
              {resending
                ? "Sending…"
                : secondsRemaining > 0
                  ? `Resend available in ${secondsRemaining}s`
                  : "Resend verification email"}
            </button>
            {secondsRemaining > 0 && (
              <p
                className="mt-2 text-center text-xs text-slate-500"
                role="status"
              >
                You can request another verification email in {secondsRemaining}{" "}
                seconds.
              </p>
            )}
          </>
        )}
        <p className="mt-7 text-center text-sm text-slate-500">
          <Link
            to={signInPath}
            className="font-semibold text-indigo-700 hover:text-indigo-800"
          >
            Back to sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
