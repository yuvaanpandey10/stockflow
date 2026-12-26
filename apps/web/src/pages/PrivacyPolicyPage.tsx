import { Link } from "react-router";

function PrivacyPolicyPage() {
  return (
    <main
      className="min-h-screen bg-slate-50 px-5 py-12 sm:px-8 sm:py-16"
      id="main-content"
      tabIndex={-1}
    >
      <article className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white px-6 py-9 shadow-sm sm:px-10 sm:py-12">
        <Link
          className="text-sm font-semibold text-indigo-700 hover:text-indigo-800"
          to="/welcome"
        >
          ← StockFlow
        </Link>
        <p className="mt-8 text-xs font-semibold tracking-[0.18em] text-indigo-700 uppercase">
          Legal
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-slate-500">
          Last updated: December 26, 2026
        </p>

        <div className="mt-9 space-y-7 text-sm leading-7 text-slate-600">
          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              About this policy
            </h2>
            <p className="mt-2">
              This policy explains how StockFlow handles information when you
              use the StockFlow website and application. StockFlow is a
              portfolio and demonstration project. Do not enter real customer,
              payment-card, or other sensitive business information into a demo
              workspace.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Information the app may process
            </h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                Account information you provide, such as your name and email
                address, and information needed to authenticate your session.
              </li>
              <li>
                Shop or workspace details you enter, such as its name, currency,
                and time zone.
              </li>
              <li>
                Product catalogue, inventory quantities and movements, and sales
                records that you create in the application.
              </li>
              <li>
                Technical information required to operate, secure, troubleshoot,
                and maintain the website and its services, which may be recorded
                by the infrastructure providers hosting them.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              How information is used
            </h2>
            <p className="mt-2">
              Information is used to provide account access and the app's
              existing catalogue, inventory, checkout, and reporting features;
              maintain service security; diagnose errors; and operate the
              demonstration. This policy does not claim that the app uses
              advertising profiles or sells personal information.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Service providers
            </h2>
            <p className="mt-2">
              StockFlow is hosted using third-party infrastructure services.
              Information needed to deliver the app may be handled by those
              providers under their own terms and privacy policies. Their
              systems and policies may change over time.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Retention and security
            </h2>
            <p className="mt-2">
              Information may remain in application databases and service logs
              for as long as needed to operate, secure, and maintain the
              project. No specific deletion schedule or security outcome is
              promised by this policy. Avoid entering information that you would
              not want stored in a demonstration system.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Your choices and questions
            </h2>
            <p className="mt-2">
              Do not use the demo for real personal or business records. For
              questions about this policy or a request concerning information
              you have entered, use the contact details on our{" "}
              <Link
                className="font-semibold text-indigo-700 hover:underline"
                to="/contact"
              >
                Contact page
              </Link>
              . A request may require enough information to identify the
              relevant account, but do not post passwords or sensitive details
              in a public issue.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">Changes</h2>
            <p className="mt-2">
              This policy may be updated as the project changes. The date at the
              top of this page indicates when this version was last revised.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}

export default PrivacyPolicyPage;
