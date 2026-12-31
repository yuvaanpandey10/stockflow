import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import { useAuth } from "../../../auth/AuthProvider";
import { ApiError } from "../../../lib/auth-api";
import { useSSRData } from "../../../ssr/SSRDataContext";

type AuthMode = "login" | "register";

const inputClass = "sf-input mt-2 min-h-12 rounded-xl px-4 text-sm";

function BrandMark() {
  return (
    <Link
      aria-label="StockFlow home"
      className="inline-flex items-center gap-3 rounded-lg"
      to="/login"
    >
      <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-base font-bold text-white shadow-lg shadow-indigo-600/20">
        S
      </span>
      <span className="text-xl font-semibold tracking-tight text-slate-950">
        StockFlow
      </span>
    </Link>
  );
}

function AuthPage({ mode }: { mode: AuthMode }) {
  const demoMode =
    useSSRData<boolean>("demoMode") ??
    import.meta.env?.VITE_DEMO_MODE === "true";
  const isRegister = mode === "register" && !demoMode;
  const { login, register } = useAuth();
  const location = useLocation();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const emailHasValue = email.trim().length > 0;
  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const requestedReturnTo = new URLSearchParams(location.search).get(
    "returnTo",
  );
  const safeReturnTo =
    requestedReturnTo?.startsWith("/") &&
    !requestedReturnTo.startsWith("//") &&
    !requestedReturnTo.includes("\\")
      ? requestedReturnTo
      : null;
  const destination = safeReturnTo ?? "/dashboard";
  const verificationPath = `/verify-email?email=${encodeURIComponent(email)}${
    safeReturnTo ? `&returnTo=${encodeURIComponent(safeReturnTo)}` : ""
  }`;

  useEffect(() => {
    try {
      if (safeReturnTo) {
        window.localStorage.setItem(
          "stockflow.pending-return-to",
          safeReturnTo,
        );
      } else {
        window.localStorage.removeItem("stockflow.pending-return-to");
      }
    } catch {
      // The invitation can be reopened from email if browser storage is unavailable.
    }
  }, [safeReturnTo]);

  useEffect(() => {
    if (demoMode && mode === "register") {
      window.location.replace("/login");
    }
  }, [demoMode, mode]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNeedsVerification(false);
    setFieldErrors({});
    if (isRegister && !emailIsValid) {
      setError("Please enter a valid email address.");
      return;
    }
    setSubmitting(true);

    try {
      if (isRegister) {
        await register({ firstName, lastName, email, password });
        try {
          if (safeReturnTo) {
            window.localStorage.setItem(
              "stockflow.pending-return-to",
              safeReturnTo,
            );
          } else {
            window.localStorage.removeItem("stockflow.pending-return-to");
          }
        } catch {
          // The invite can be reopened from email if browser storage is unavailable.
        }
        window.location.assign(verificationPath);
        return;
      }
      await login({ email, password });
      window.location.assign(destination);
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setNeedsVerification(
          !isRegister &&
            caught.status === 403 &&
            caught.message.toLowerCase().includes("verify your email"),
        );
        setFieldErrors(caught.fieldErrors);
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "Something went wrong. Please try again.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  function fieldError(name: string): string | undefined {
    return fieldErrors[name]?.[0];
  }

  return (
    <main
      className="relative isolate min-h-screen overflow-hidden bg-slate-50 px-4 py-6 text-slate-950 sm:px-6 sm:py-10 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-40 -top-40 size-[30rem] rounded-full bg-blue-200/50 blur-3xl" />
        <div className="absolute -bottom-48 -right-32 size-[34rem] rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(100,116,139,0.12)_1px,transparent_0)] bg-[size:26px_26px] opacity-40" />
      </div>

      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-7xl items-center justify-center sm:min-h-[calc(100vh-5rem)]">
        <div className="grid w-full overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/10 lg:min-h-[min(48rem,calc(100vh-5rem))] lg:grid-cols-[minmax(0,1.05fr)_minmax(25rem,0.95fr)]">
          <section
            aria-labelledby="auth-story-title"
            className="relative hidden overflow-hidden bg-slate-950 px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-14 xl:py-12"
          >
            <div
              aria-hidden="true"
              className="absolute -right-44 -top-40 size-[34rem] rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="absolute -right-20 -top-16 size-[25rem] rounded-full border border-white/10"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-40 -left-32 size-[30rem] rounded-full bg-indigo-500/20 blur-3xl"
            />

            <div className="relative">
              <BrandMark />
            </div>

            <div className="relative max-w-xl py-12">
              <p className="inline-flex items-center gap-2 rounded-full border border-indigo-300/25 bg-indigo-300/10 px-3 py-1.5 text-[11px] font-bold tracking-[0.18em] text-indigo-200">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-indigo-300"
                />
                INVENTORY, IN CONTROL
              </p>
              <h1
                id="auth-story-title"
                className="mt-7 text-4xl leading-[1.1] font-semibold tracking-tight xl:text-5xl"
              >
                Run your business with a clearer view.
              </h1>
              <p className="mt-6 max-w-lg text-sm leading-7 text-slate-300 xl:text-base">
                Keep products, stock, and sales connected. Spend less time
                searching for answers and more time moving your business
                forward.
              </p>

              <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
                {["Know your stock", "Track changes", "Make decisions"].map(
                  (item, index) => (
                    <div
                      className="rounded-2xl border border-white/10 bg-white/[0.06] px-3 py-4 text-xs leading-5 text-slate-200 backdrop-blur-sm"
                      key={item}
                    >
                      <span className="mb-4 flex size-7 items-center justify-center rounded-lg bg-indigo-400/15 text-xs font-bold text-indigo-200">
                        0{index + 1}
                      </span>
                      {item}
                    </div>
                  ),
                )}
              </div>

              <div className="mt-8 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <div
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-lg text-white"
                >
                  ↗
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    One connected workspace
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    Products, inventory, checkout, and reporting together.
                  </p>
                </div>
              </div>
            </div>

            <p className="relative text-xs text-slate-400">
              Clear stock records. Confident decisions.
            </p>
          </section>

          <section className="flex min-w-0 items-center justify-center px-5 py-9 sm:px-10 sm:py-12 lg:px-10 xl:px-14">
            <div className="w-full max-w-md">
              <div className="mb-10 flex items-center justify-between gap-4 lg:hidden">
                <BrandMark />
                <span className="rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-[10px] font-bold tracking-wider text-indigo-700">
                  STOCKFLOW
                </span>
              </div>

              <div>
                <p className="text-xs font-bold tracking-[0.18em] text-indigo-700">
                  {isRegister ? "GET STARTED" : "WELCOME BACK"}
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-[2.1rem]">
                  {isRegister ? "Create your account" : "Sign in to StockFlow"}
                </h2>
                <p className="mt-3 text-sm leading-6 text-slate-500">
                  {isRegister
                    ? "Start building a clearer picture of your business."
                    : "Enter your details to access your workspace."}
                </p>
              </div>

              {demoMode && (
                <p className="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm leading-6 text-indigo-950">
                  Portfolio demo access. Sign in with the reviewer account
                  provided by the maintainer. Public registration is disabled.
                </p>
              )}

              <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
                {error && (
                  <div
                    aria-live="polite"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
                    role="alert"
                  >
                    {error}
                    {needsVerification && (
                      <p className="mt-2">
                        <Link
                          className="font-semibold underline"
                          to={`/verify-email?email=${encodeURIComponent(email)}`}
                        >
                          Open email verification and resend the link
                        </Link>
                      </p>
                    )}
                  </div>
                )}

                {isRegister && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-semibold text-slate-700">
                      First name
                      <input
                        autoComplete="given-name"
                        className={inputClass}
                        maxLength={80}
                        onChange={(event) => setFirstName(event.target.value)}
                        required
                        value={firstName}
                      />
                      {fieldError("firstName") && (
                        <span className="mt-1 block text-xs font-medium text-rose-700">
                          {fieldError("firstName")}
                        </span>
                      )}
                    </label>
                    <label className="block text-sm font-semibold text-slate-700">
                      Last name
                      <input
                        autoComplete="family-name"
                        className={inputClass}
                        maxLength={80}
                        onChange={(event) => setLastName(event.target.value)}
                        required
                        value={lastName}
                      />
                      {fieldError("lastName") && (
                        <span className="mt-1 block text-xs font-medium text-rose-700">
                          {fieldError("lastName")}
                        </span>
                      )}
                    </label>
                  </div>
                )}

                <label className="block text-sm font-semibold text-slate-700">
                  Email address
                  <input
                    autoComplete="email"
                    className={inputClass}
                    maxLength={320}
                    aria-invalid={isRegister && emailHasValue && !emailIsValid}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@company.com"
                    required
                    type="email"
                    value={email}
                  />
                  {isRegister && emailHasValue && !emailIsValid && (
                    <span
                      className="mt-1 block text-xs font-medium text-rose-700"
                      role="status"
                    >
                      Please enter a valid email address.
                    </span>
                  )}
                  {isRegister && emailHasValue && emailIsValid && (
                    <span
                      className="mt-1 block text-xs font-medium text-emerald-700"
                      role="status"
                    >
                      Valid email address.
                    </span>
                  )}
                  {fieldError("email") && (
                    <span className="mt-1 block text-xs font-medium text-rose-700">
                      {fieldError("email")}
                    </span>
                  )}
                </label>

                <label className="block text-sm font-semibold text-slate-700">
                  Password
                  <div className="relative">
                    <input
                      autoComplete={
                        isRegister ? "new-password" : "current-password"
                      }
                      className={`${inputClass} pr-20`}
                      maxLength={128}
                      minLength={isRegister ? 12 : 1}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={
                        isRegister ? "At least 12 characters" : "Your password"
                      }
                      required
                      type={showPassword ? "text" : "password"}
                      value={password}
                    />
                    <button
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute inset-y-0 right-3 my-auto rounded-md px-2 text-xs font-semibold text-slate-500 transition hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                      onClick={() => setShowPassword((current) => !current)}
                      type="button"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {fieldError("password") && (
                    <span className="mt-1 block text-xs font-medium text-rose-700">
                      {fieldError("password")}
                    </span>
                  )}
                  {isRegister && (
                    <span className="mt-2 block text-xs font-normal text-slate-500">
                      Use at least 12 characters.
                    </span>
                  )}
                </label>

                <button
                  className="sf-btn sf-btn-primary flex min-h-12 w-full rounded-xl px-5 text-sm shadow-lg shadow-blue-600/20"
                  disabled={submitting}
                  type="submit"
                >
                  {submitting && (
                    <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}
                  {submitting
                    ? "Please wait…"
                    : isRegister
                      ? "Create account"
                      : "Sign in"}
                </button>
              </form>

              {!isRegister && !demoMode && (
                <p className="mt-6 text-center text-sm">
                  <Link
                    className="font-semibold text-indigo-700 hover:text-indigo-800"
                    to="/forgot-password"
                  >
                    Forgot your password?
                  </Link>
                </p>
              )}

              {!demoMode && (
                <p className="mt-7 text-center text-sm text-slate-500">
                  {isRegister
                    ? "Already have an account?"
                    : "New to StockFlow?"}{" "}
                  <Link
                    className="font-semibold text-indigo-700 transition hover:text-indigo-800"
                    to={
                      isRegister
                        ? "/login"
                        : safeReturnTo
                          ? `/signup?returnTo=${encodeURIComponent(safeReturnTo)}`
                          : "/signup"
                    }
                  >
                    {isRegister ? "Sign in" : "Create an account"}
                  </Link>
                </p>
              )}

              <p className="mt-9 text-center text-xs leading-5 text-slate-500">
                By continuing, you agree to use StockFlow responsibly and keep
                your account credentials secure.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default AuthPage;
