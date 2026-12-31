import { Link } from "react-router";

function ContactPage() {
  return (
    <main
      className="min-h-screen bg-surface px-5 py-12 sm:px-8 sm:py-16"
      id="main-content"
      tabIndex={-1}
    >
      <article className="mx-auto max-w-3xl rounded-3xl border border-line bg-surface px-6 py-9 shadow-sm sm:px-10 sm:py-12">
        <Link
          className="text-sm font-semibold text-brand hover:text-brand"
          to="/welcome"
        >
          ← StockFlow
        </Link>
        <p className="mt-8 text-xs font-semibold tracking-[0.18em] text-brand uppercase">
          Get in touch
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
          Contact
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-fg-muted">
          StockFlow is a portfolio project. There is no contact form on this
          site, and nothing here will pretend to submit a message.
        </p>

        <section className="mt-9 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold text-fg">
            Questions and feedback
          </h2>
          <p className="mt-2 text-sm leading-7 text-fg-muted">
            For general questions, bug reports, or suggestions, open an issue in
            the public StockFlow GitHub repository. Please do not include
            passwords, private account details, customer information, or other
            sensitive data in a public issue.
          </p>
          <a
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand transition hover:bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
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

        <section className="mt-7">
          <h2 className="text-lg font-semibold text-fg">
            Security concerns
          </h2>
          <p className="mt-2 text-sm leading-7 text-fg-muted">
            Please do not publish vulnerability details in a public issue. If
            the repository's GitHub Security tab offers private vulnerability
            reporting, use that channel. Otherwise, avoid sharing exploit
            details publicly.
          </p>
        </section>

        <p className="mt-9 border-t border-line pt-6 text-sm text-fg-muted">
          You can also review our{" "}
          <Link
            className="font-semibold text-brand hover:underline"
            to="/privacy"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            className="font-semibold text-brand hover:underline"
            to="/terms"
          >
            Terms of Use
          </Link>
          .
        </p>
      </article>
    </main>
  );
}

export default ContactPage;
