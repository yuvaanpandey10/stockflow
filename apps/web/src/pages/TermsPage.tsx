import { Link } from "react-router";

function TermsPage() {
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
          Terms of Use
        </h1>
        <p className="mt-3 text-sm text-slate-500">
          Last updated: December 26, 2026
        </p>

        <div className="mt-9 space-y-7 text-sm leading-7 text-slate-600">
          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Using StockFlow
            </h2>
            <p className="mt-2">
              StockFlow is a portfolio and demonstration application. By
              accessing it, you agree to use it lawfully and in a way that does
              not interfere with the service or other users. These terms apply
              to the website and application.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Demo use only
            </h2>
            <p className="mt-2">
              The application is provided for evaluation and demonstration, not
              as a production system for managing live business operations. Use
              fictional sample information. Do not rely on it as the sole record
              of inventory, transactions, accounting, or other business-critical
              information.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Your responsibilities
            </h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>Provide accurate information when creating an account.</li>
              <li>Keep your sign-in credentials private and secure.</li>
              <li>
                Do not attempt to access another person's account or data.
              </li>
              <li>
                Do not misuse the service, disrupt its operation, probe it
                without authorization, or upload unlawful or harmful material.
              </li>
              <li>Keep your own copy of any information you need to retain.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Availability and changes
            </h2>
            <p className="mt-2">
              The project may be changed, suspended, or discontinued at any
              time. Features may be incomplete, unavailable, or contain errors.
              No service level, backup, recovery time, or uninterrupted
              availability is promised.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">Ownership</h2>
            <p className="mt-2">
              The StockFlow name, application design, and project materials
              remain subject to their applicable intellectual-property rights
              and open-source licence notices. These terms do not transfer
              ownership of the project to you.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">Disclaimer</h2>
            <p className="mt-2">
              To the extent permitted by applicable law, StockFlow is provided
              “as is” and “as available”, without warranties of any kind. You
              are responsible for deciding whether the demonstration is suitable
              for your evaluation needs. Nothing on this site is professional,
              accounting, or legal advice.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">Limitation</h2>
            <p className="mt-2">
              To the extent permitted by applicable law, the project maintainers
              are not liable for indirect, incidental, special, consequential,
              or loss-of- data damages arising from use of or inability to use
              the demonstration. Nothing in these terms limits rights or
              liability that cannot legally be excluded.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Updates and contact
            </h2>
            <p className="mt-2">
              These terms may be revised as the project evolves. Continued use
              after an updated version is posted means you accept the revised
              terms to the extent permitted by law. Questions can be sent
              through the channels listed on the{" "}
              <Link
                className="font-semibold text-indigo-700 hover:underline"
                to="/contact"
              >
                Contact page
              </Link>
              .
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}

export default TermsPage;
