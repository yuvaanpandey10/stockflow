import { Link } from "react-router";

function TermsPage() {
  return (
    <main
      className="min-h-dvh bg-surface px-5 py-12 sm:px-8 sm:py-16"
      id="main-content"
      tabIndex={-1}
    >
      <article className="mx-auto max-w-3xl rounded-3xl border border-line bg-surface px-6 py-9 shadow-sm sm:px-10 sm:py-12">
        <Link
          className="text-sm font-semibold text-link hover:text-link"
          to="/welcome"
        >
          ← StockFlow
        </Link>
        <p className="mt-8 text-xs font-semibold tracking-[0.18em] text-link uppercase">
          Legal
        </p>
        <h1 className="mt-3 text-fg sf-page-title">Terms of Use</h1>
        <p className="mt-3 text-sm text-fg-muted">
          Last updated: January 1, 2027
        </p>

        <div className="mt-9 space-y-7 text-sm leading-7 text-fg-muted">
          <section>
            <h2 className="text-fg sf-section-title">Using StockFlow</h2>
            <p className="mt-2">
              These terms govern access to the StockFlow website and
              application. Use the service lawfully, protect your account
              credentials, and comply with the policies and laws that apply to
              your business.
            </p>
          </section>
          <section>
            <h2 className="text-fg sf-section-title">
              Account and workspace responsibilities
            </h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>Provide accurate account and workspace information.</li>
              <li>
                Keep authentication credentials and active sessions secure.
              </li>
              <li>
                Only access organizations and records you are authorized to use.
              </li>
              <li>
                Review user permissions and promptly remove access that is no
                longer required.
              </li>
              <li>
                Do not misuse the service, interfere with its operation, or
                upload unlawful or harmful material.
              </li>
              <li>
                Maintain any independent business records required by your
                organization or law.
              </li>
            </ul>
          </section>
          <section>
            <h2 className="text-fg sf-section-title">
              Availability and service changes
            </h2>
            <p className="mt-2">
              StockFlow is under active development. Features, availability, and
              service providers may change. No service-level, backup, recovery
              time, or uninterrupted-availability commitment applies unless
              separately agreed in writing.
            </p>
          </section>
          <section>
            <h2 className="text-fg sf-section-title">
              Business records and decisions
            </h2>
            <p className="mt-2">
              You are responsible for the accuracy of information entered into
              StockFlow and for reviewing business reports before relying on
              them. StockFlow is not an accounting, tax, legal, or payment
              processing service.
            </p>
          </section>
          <section>
            <h2 className="text-fg sf-section-title">Ownership</h2>
            <p className="mt-2">
              The StockFlow name, application, design, and project materials
              remain subject to their applicable intellectual-property rights.
              These terms do not transfer ownership of the service or its
              underlying materials.
            </p>
          </section>
          <section>
            <h2 className="text-fg sf-section-title">
              Disclaimer and limitation
            </h2>
            <p className="mt-2">
              To the extent permitted by applicable law, the service is provided
              “as is” and “as available”, without warranties of any kind. To the
              extent permitted by law, maintainers are not liable for indirect,
              incidental, special, consequential, or data-loss damages arising
              from use of or inability to use the service. Nothing here limits
              rights or liability that cannot legally be excluded.
            </p>
          </section>
          <section>
            <h2 className="text-fg sf-section-title">Updates and contact</h2>
            <p className="mt-2">
              These terms may be revised as the product and its operating model
              evolve. Questions can be sent through the channels listed on the{" "}
              <Link
                className="font-semibold text-link hover:underline"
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
