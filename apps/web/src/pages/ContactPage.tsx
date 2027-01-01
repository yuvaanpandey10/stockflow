import { Link } from "react-router";

function ContactPage() {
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
          Get in touch
        </p>
        <h1 className="mt-3 text-fg sf-page-title">Contact</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-fg-muted">
          For product questions, bug reports, or feedback, use the StockFlow
          repository issue tracker. Do not include passwords, access tokens,
          private account details, customer records, or other sensitive data.
        </p>
        <section className="mt-9 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-fg sf-section-title">
            Product support and feedback
          </h2>
          <p className="mt-2 text-sm leading-7 text-fg-muted">
            Public issues are appropriate for reproducible defects and general
            product suggestions. For security vulnerabilities, use GitHub's
            private vulnerability reporting when available; do not publish
            exploit details.
          </p>
          <a
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand transition hover:bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
            href="https://github.com/yuvaanpandey10/stockflow/issues"
            rel="noreferrer"
            target="_blank"
          >
            Open GitHub issues
            <span aria-hidden="true" className="ml-2">
              ↗
            </span>
          </a>
        </section>
        <p className="mt-9 border-t border-line pt-6 text-sm text-fg-muted">
          Review the{" "}
          <Link
            className="font-semibold text-link hover:underline"
            to="/privacy"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link className="font-semibold text-link hover:underline" to="/terms">
            Terms of Use
          </Link>
          .
        </p>
      </article>
    </main>
  );
}

export default ContactPage;
