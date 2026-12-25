import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { ApiError } from "../lib/auth-api";

type AuthMode = "login" | "register";

const demoMode = import.meta.env.VITE_DEMO_MODE === "true";

const inputClass =
  "mt-2 block min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-950 outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";

function BrandMark() {
  return (
    <Link
      aria-label="StockFlow home"
      className="inline-flex items-center gap-3"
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
  const isRegister = mode === "register" && !demoMode;
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const destination = (location.state as { from?: string } | null)?.from ?? "/";

  useEffect(() => {
    if (demoMode && mode === "register") {
      navigate("/login", { replace: true });
    }
  }, [mode, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      if (isRegister) {
        await register({ firstName, lastName, email, password });
      } else {
        await login({ email, password });
      }

      navigate(destination, { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setFieldErrors(caught.fieldErrors);
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function fieldError(name: string): string | undefined {
    return fieldErrors[name]?.[0];
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.85fr)]">
      <section className="relative hidden overflow-hidden bg-slate-950 px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">
        <div
          aria-hidden="true"
          className="absolute -right-36 -bottom-40 size-[34rem] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="absolute -right-16 -bottom-20 size-[24rem] rounded-full border border-white/10"
        />
        <div className="relative">
          <BrandMark />
        </div>
        <div className="relative max-w-xl py-16">
          <p className="text-xs font-semibold tracking-[0.22em] text-indigo-300 uppercase">
            Inventory, in control
          </p>
          <h1 className="mt-6 text-5xl leading-[1.12] font-semibold tracking-tight xl:text-6xl">
            Run your business with a clearer view.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-8 text-slate-300">
            Keep products, stock, and sales connected. Spend less time searching
            for answers and more time moving your business forward.
          </p>
          <div className="mt-12 grid max-w-lg grid-cols-3 gap-3">
            {["Know your stock", "Track changes", "Make decisions"].map(
              (item) => (
                <div
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-4 text-xs leading-5 text-slate-300"
                  key={item}
                >
                  <span className="mb-3 block size-2 rounded-full bg-indigo-400" />
                  {item}
                </div>
              ),
            )}
          </div>
        </div>
        <p className="relative text-xs text-slate-400">
          Clear stock records. Confident decisions.
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-12 lg:hidden">
            <BrandMark />
          </div>

          <div>
            <p className="text-sm font-semibold text-indigo-700">
              {isRegister ? "GET STARTED" : "WELCOME BACK"}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
              {isRegister ? "Create your account" : "Sign in to StockFlow"}
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              {isRegister
                ? "Start building a clearer picture of your business."
                : "Enter your details to access your workspace."}
            </p>
          </div>

          {demoMode && (
            <p className="mt-6 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm leading-6 text-indigo-900">
              Portfolio demo access. Sign in with the reviewer account provided
              by the maintainer. Public registration is disabled.
            </p>
          )}

          <form className="mt-9 space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div
                aria-live="polite"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-800"
                role="alert"
              >
                {error}
              </div>
            )}

            {isRegister && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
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
                    <span className="mt-1 block text-xs text-rose-700">
                      {fieldError("firstName")}
                    </span>
                  )}
                </label>
                <label className="block text-sm font-medium text-slate-700">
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
                    <span className="mt-1 block text-xs text-rose-700">
                      {fieldError("lastName")}
                    </span>
                  )}
                </label>
              </div>
            )}

            <label className="block text-sm font-medium text-slate-700">
              Email address
              <input
                autoComplete="email"
                className={inputClass}
                maxLength={320}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                required
                type="email"
                value={email}
              />
              {fieldError("email") && (
                <span className="mt-1 block text-xs text-rose-700">
                  {fieldError("email")}
                </span>
              )}
            </label>

            <label className="block text-sm font-medium text-slate-700">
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
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-3 my-auto rounded-md px-2 text-xs font-semibold text-slate-500 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
                  onClick={() => setShowPassword((current) => !current)}
                  type="button"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              {fieldError("password") && (
                <span className="mt-1 block text-xs text-rose-700">
                  {fieldError("password")}
                </span>
              )}
              {isRegister && (
                <span className="mt-2 block text-xs text-slate-600">
                  Use at least 12 characters.
                </span>
              )}
            </label>

            <button
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/15 transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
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

          {!demoMode && (
            <p className="mt-8 text-center text-sm text-slate-500">
              {isRegister ? "Already have an account?" : "New to StockFlow?"}{" "}
              <Link
                className="font-semibold text-indigo-700 hover:text-indigo-800"
                to={isRegister ? "/login" : "/register"}
              >
                {isRegister ? "Sign in" : "Create an account"}
              </Link>
            </p>
          )}

          <p className="mt-12 text-center text-xs leading-5 text-slate-600">
            By continuing, you agree to use StockFlow responsibly and keep your
            account credentials secure.
          </p>
        </div>
      </section>
    </main>
  );
}

export default AuthPage;
