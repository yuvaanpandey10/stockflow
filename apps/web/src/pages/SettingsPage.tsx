import { useActiveOrganization } from "../auth/ActiveOrganizationProvider";

function SettingsPage() {
  const {
    organizations,
    activeOrganization,
    loading,
    error,
    selectOrganization,
  } = useActiveOrganization();
  return (
    <div className="min-w-0 space-y-8">
      <header>
        <p className="text-sm font-medium text-indigo-700">WORKSPACE</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
          Settings
        </h1>
        <p className="mt-3 text-sm text-slate-500">
          View your current shop details and choose which shop is active.
        </p>
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}
      <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-950">Active shop</h2>
        {loading ? (
          <p className="mt-4 text-sm text-slate-500">Loading shops…</p>
        ) : organizations.length > 0 ? (
          <>
            <label
              className="mt-4 block text-sm font-medium text-slate-700"
              htmlFor="settings-shop"
            >
              Choose shop
            </label>
            <select
              id="settings-shop"
              value={activeOrganization?.id ?? ""}
              onChange={(event) => selectOrganization(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Shop name</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {activeOrganization?.name ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Currency</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {activeOrganization?.currencyCode ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Timezone</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {activeOrganization?.timezone ?? "—"}
                </dd>
              </div>
            </dl>
            <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-6 text-slate-500">
              These details are shown from your existing shop record. Editing
              shop details is not currently available in StockFlow.
            </p>
          </>
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            No shop is connected to this account yet.
          </p>
        )}
      </section>
    </div>
  );
}
export default SettingsPage;
