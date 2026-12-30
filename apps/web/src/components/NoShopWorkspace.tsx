import { Link, useLocation } from "react-router";

const sectionCopy: Record<string, { title: string; description: string }> = {
  "/products": {
    title: "Products become available after shop setup",
    description:
      "Create a shop first, then add and organize the products you sell.",
  },
  "/inventory": {
    title: "Inventory needs a shop",
    description:
      "Once you create a shop, you can track stock levels and keep inventory organized.",
  },
  "/sales": {
    title: "Sales tracking needs a shop",
    description:
      "Create a shop whenever you’re ready to record sales and follow business activity.",
  },
  "/reports": {
    title: "Reports will appear here after setup",
    description:
      "Shop reports use your product, inventory, and sales activity. Nothing is being tracked yet.",
  },
};

const workspaceItems = [
  {
    title: "Products",
    description: "Organize the items you sell.",
    icon: "▦",
    path: "/products",
  },
  {
    title: "Inventory",
    description: "Track stock and quantities.",
    icon: "▤",
    path: "/inventory",
  },
  {
    title: "Sales",
    description: "Record sales and activity.",
    icon: "↗",
    path: "/sales",
  },
  {
    title: "Reports",
    description: "Understand business performance.",
    icon: "▥",
    path: "/reports",
  },
];

function NoShopWorkspace() {
  const location = useLocation();
  const section = sectionCopy[location.pathname];

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <section
        aria-labelledby="no-shop-title"
        className="overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-white via-white to-indigo-50 p-6 shadow-sm sm:p-9"
      >
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-emerald-500"
              />
              Personal workspace
            </span>
            <h1
              id="no-shop-title"
              className="mt-5 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl"
            >
              Welcome to StockFlow
            </h1>
            <p className="mt-3 max-w-xl text-base leading-7 text-slate-600">
              Your account is ready. Explore your workspace and manage your
              account now. Create a shop only when you’re ready to manage a
              business.
            </p>
          </div>
          <div
            aria-hidden="true"
            className="hidden size-24 shrink-0 items-center justify-center rounded-3xl bg-indigo-600 text-4xl font-bold text-white shadow-lg shadow-indigo-600/20 sm:flex"
          >
            S
          </div>
        </div>
        {section && (
          <div
            className="mt-7 rounded-2xl border border-indigo-100 bg-white/90 p-4 sm:p-5"
            role="status"
          >
            <p className="text-sm font-semibold text-slate-900">
              {section.title}
            </p>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              {section.description}
            </p>
          </div>
        )}
      </section>

      <section aria-labelledby="workspace-title">
        <div className="mb-4">
          <h2
            id="workspace-title"
            className="text-lg font-semibold text-slate-950"
          >
            Your workspace
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            These tools unlock when you create a shop. You can come back to them
            anytime.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {workspaceItems.map((item) => (
            <div
              key={item.path}
              className="flex min-h-32 items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5"
            >
              <span
                aria-hidden="true"
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl text-slate-600"
              >
                {item.icon}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-slate-900">
                  {item.title}
                </span>
                <span className="mt-1 block text-sm leading-5 text-slate-600">
                  {item.description}
                </span>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                  Requires a shop <span aria-hidden="true">→</span>
                </span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-lg text-emerald-700"
          >
            ✓
          </span>
          <div>
            <h2 className="font-semibold text-slate-950">
              Your account is all set
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Update your profile and account preferences without creating a
              shop.
            </p>
          </div>
        </div>
        <Link
          className="sf-btn sf-btn-secondary inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 px-5 text-sm font-semibold"
          to="/settings"
        >
          Account settings
        </Link>
      </section>

      <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
        <div>
          <h2 className="font-semibold text-slate-950">
            Ready to manage a business?
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Set up a shop to unlock products, inventory, sales, and reports. You
            can do this later.
          </p>
        </div>
        <Link
          className="sf-btn sf-btn-primary mt-4 inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-5 text-sm font-semibold sm:mt-0"
          to="/onboarding"
        >
          Create your shop
        </Link>
      </section>
    </div>
  );
}

export default NoShopWorkspace;
