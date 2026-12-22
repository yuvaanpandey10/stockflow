const summaryItems = [
  {
    label: "Products tracked",
    value: "—",
    note: "Available when your catalogue is connected",
  },
  {
    label: "Items running low",
    value: "—",
    note: "Your reorder alerts will appear here",
  },
  {
    label: "Sales today",
    value: "—",
    note: "Sales summaries are coming in a later milestone",
  },
];

const setupSteps = [
  {
    number: "01",
    title: "Secure your workspace",
    description:
      "Set up sign-in and shop access so business data stays private.",
    status: "Next milestone",
  },
  {
    number: "02",
    title: "Build your catalogue",
    description:
      "Organize products, categories, prices, and stock thresholds.",
    status: "Coming soon",
  },
  {
    number: "03",
    title: "Track every movement",
    description:
      "Record stock changes and keep a reliable history of activity.",
    status: "Coming soon",
  },
];

function OverviewPage() {
  return (
    <div className="space-y-9">
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-indigo-700">
            YOUR BUSINESS, IN VIEW
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            A clearer view of your stock.
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
            Welcome to StockFlow. Your workspace foundation is ready; the
            tools to manage products, inventory, and sales are being built.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-emerald-500"
          />
          Foundation online
        </span>
      </section>

      <section aria-label="Business summary" className="grid gap-4 md:grid-cols-3">
        {summaryItems.map((item) => (
          <article
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-950/[0.02]"
            key={item.label}
          >
            <p className="text-sm font-medium text-slate-500">{item.label}</p>
            <p className="mt-5 text-3xl font-semibold tracking-tight text-slate-300">
              {item.value}
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              {item.note}
            </p>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-indigo-100 bg-white shadow-sm shadow-slate-950/[0.02]">
        <div className="border-b border-indigo-100 bg-indigo-50/70 px-6 py-6 sm:px-8">
          <p className="text-xs font-semibold tracking-[0.16em] text-indigo-700 uppercase">
            Getting started
          </p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">
            Everything in its right place.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            StockFlow is being built around a simple promise: know what you
            have, understand what changed, and stay in control.
          </p>
        </div>
        <ol className="divide-y divide-slate-100">
          {setupSteps.map((step) => (
            <li
              className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:px-8"
              key={step.number}
            >
              <span className="text-xs font-semibold tracking-wider text-indigo-600">
                {step.number}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  {step.title}
                </h3>
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  {step.description}
                </p>
              </div>
              <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">
                {step.status}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <p className="text-center text-xs leading-5 text-slate-400">
        This preview uses no sample business figures. Live metrics will appear
        after the workspace and inventory workflows are connected.
      </p>
    </div>
  );
}

export default OverviewPage;
