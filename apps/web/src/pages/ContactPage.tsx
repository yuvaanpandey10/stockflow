import { Link } from "react-router";

function ContactPage() {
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
          Get in touch
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
          Contact
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-600">
          StockFlow is a portfolio project. There is no contact form on this
          site, and nothing here will pretend to submit a message.
        </p>

        <section className="mt-9 rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <h2 className="text-lg font-semibold text-slate-900">
            Questions and feedback
          </h2>
          <p className="mt-2 text-sm leading-7 text-slate-600">
            For general questions, bug reports, or suggestions, open an issue in
            the public StockFlow GitHub repository. Please do not include
            passwords, private account details, customer information, or other
            sensitive data in a public issue.
          </p>
          <a
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-indigo-600 px-5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
          <h2 className="text-lg font-semibold text-slate-900">
            Security concerns
          </h2>
          <p className="mt-2 text-sm leading-7 text-slate-600">
            Please do not publish vulnerability details in a public issue. If
            the repository's GitHub Security tab offers private vulnerability
            reporting, use that channel. Otherwise, avoid sharing exploit
            details publicly.
          </p>
        </section>

        <p className="mt-9 border-t border-slate-200 pt-6 text-sm text-slate-500">
          You can also review our{" "}
          <Link
            className="font-semibold text-indigo-700 hover:underline"
            to="/privacy"
          >
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link
            className="font-semibold text-indigo-700 hover:underline"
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
