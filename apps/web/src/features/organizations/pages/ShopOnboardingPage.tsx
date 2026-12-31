import { useEffect, useState, type FormEvent } from "react";
import {
  useActiveOrganization,
} from "../../../auth/ActiveOrganizationProvider";
import {
  OrganizationApiError,
  organizationApi,
} from "../../../lib/organization-api";

function createSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function ShopOnboardingPage() {
  const { refreshOrganizations } = useActiveOrganization();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [timezone, setTimezone] = useState("UTC");

  useEffect(() => {
    setTimezone(getBrowserTimezone());
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    try {
      await organizationApi.create({
        name: name.trim(),
        slug: slug.trim(),
        currencyCode: currencyCode.trim().toUpperCase(),
        timezone: timezone.trim(),
      });
      await refreshOrganizations();

      window.location.assign("/dashboard");
    } catch (caught) {
      if (caught instanceof OrganizationApiError) {
        setError(caught.message);
        setFieldErrors(caught.fieldErrors);
      } else {
        setError("Unable to create your shop. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";

  function fieldError(field: string) {
    const message = fieldErrors[field]?.[0];
    return message ? (
      <p className="mt-1.5 text-xs text-rose-600">{message}</p>
    ) : null;
  }

  return (
    <main
      className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 sm:px-6"
      id="main-content"
      tabIndex={-1}
    >
      <div className="w-full max-w-xl">
        <div className="mb-8 flex items-center justify-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
            S
          </span>
          <span className="text-xl font-semibold tracking-tight text-slate-950">
            StockFlow
          </span>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          <p className="text-xs font-semibold tracking-[0.16em] text-indigo-700 uppercase">
            First-time setup
          </p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            Create your shop
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Set up your business workspace. You’ll become its owner, and can
            invite teammates in a future StockFlow update.
          </p>

          {error && (
            <div
              aria-live="polite"
              className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              role="alert"
            >
              {error}
            </div>
          )}

          <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
            <div>
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="shop-name"
              >
                Shop name
              </label>
              <input
                autoComplete="organization"
                className={inputClass}
                id="shop-name"
                maxLength={160}
                minLength={2}
                onChange={(event) => {
                  const nextName = event.target.value;
                  setName(nextName);
                  if (!slugEdited) setSlug(createSlug(nextName));
                }}
                placeholder="e.g. Himalayan Goods"
                required
                value={name}
              />
              {fieldError("name")}
            </div>

            <div>
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="shop-slug"
              >
                Shop URL
              </label>
              <div className="mt-2 flex min-h-12 items-center overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-500/10">
                <span className="whitespace-nowrap pl-4 text-sm text-slate-600">
                  stockflow.app/
                </span>
                <input
                  autoCapitalize="none"
                  autoComplete="off"
                  className="min-w-0 flex-1 border-0 bg-transparent px-2 py-3 text-sm text-slate-900 outline-none"
                  id="shop-slug"
                  maxLength={80}
                  minLength={3}
                  onChange={(event) => {
                    setSlugEdited(true);
                    setSlug(createSlug(event.target.value));
                  }}
                  placeholder="your-shop"
                  required
                  value={slug}
                />
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Lowercase letters, numbers, and hyphens. This must be unique.
              </p>
              {fieldError("slug")}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="currency"
                >
                  Currency code
                </label>
                <input
                  autoCapitalize="characters"
                  className={inputClass}
                  id="currency"
                  maxLength={3}
                  minLength={3}
                  onChange={(event) =>
                    setCurrencyCode(event.target.value.toUpperCase())
                  }
                  placeholder="USD"
                  required
                  value={currencyCode}
                />
                <p className="mt-1.5 text-xs text-slate-600">
                  Three-letter currency code, such as USD or NPR.
                </p>
                {fieldError("currencyCode")}
              </div>

              <div>
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="timezone"
                >
                  Timezone
                </label>
                <input
                  className={inputClass}
                  id="timezone"
                  maxLength={64}
                  onChange={(event) => setTimezone(event.target.value)}
                  placeholder="Asia/Kathmandu"
                  required
                  value={timezone}
                />
                <p className="mt-1.5 text-xs text-slate-600">
                  Your browser’s timezone is prefilled.
                </p>
                {fieldError("timezone")}
              </div>
            </div>

            <button
              className="mt-2 min-h-12 w-full rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={submitting}
              type="submit"
            >
              {submitting ? "Creating your shop…" : "Create shop"}
            </button>
          </form>
        </section>

        <p className="mt-6 text-center text-xs leading-5 text-slate-600">
          Your shop and owner access are created together securely.
        </p>
      </div>
    </main>
  );
}

export default ShopOnboardingPage;
