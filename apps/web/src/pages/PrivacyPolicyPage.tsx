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
          Last updated: December 27, 2026
        </p>

        <div className="mt-9 space-y-7 text-sm leading-7 text-slate-600">
          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              About this policy
            </h2>
            <p className="mt-2">
              StockFlow is a portfolio and demonstration project. This policy
              describes information handled by the application as it is
              currently implemented. Features and service providers may change
              as the project evolves. Do not enter real customer, payment-card,
              or other sensitive business information into a demo workspace.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Information stored in your account
            </h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>
                Account details: your first and last name, email address, a
                password hash (not your plain-text password), account status,
                and account timestamps.
              </li>
              <li>
                Session records: a hash of the session token, its expiry,
                creation and last-use timestamps, and whether it has been
                revoked. The session token itself is sent in an HTTP-only cookie
                and is not stored in browser local storage.
              </li>
              <li>
                Workspace information: shop name, URL slug, currency, time zone,
                membership and role information, and categories you create.
              </li>
              <li>
                Business records you enter: product names, descriptions, SKUs,
                prices, units, stock quantities and reorder levels; stock
                movements; and sales, sale items, quantities, prices, totals,
                currency, and the account that recorded a sale.
              </li>
              <li>
                Account email tokens: the app stores hashes of one-time email
                verification and password-reset tokens, along with expiry and
                use timestamps. Raw tokens are included only in the relevant
                email links.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Browser storage
            </h2>
            <p className="mt-2">
              The web app uses browser local storage for your display theme
              preference and the ID of your last selected shop. These values
              help remember your interface preferences between visits. The
              authentication session is handled separately using a
              server-validated, HTTP-only cookie.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Operational logs and error monitoring
            </h2>
            <p className="mt-2">
              The API writes operational request logs containing a generated
              request ID, HTTP method, request path, response status, and
              request duration. Error logs can also include the request ID,
              method, path, status, and error type. The application code does
              not intentionally put request bodies, passwords, session cookies,
              or raw session tokens in these log records.
            </p>
            <p className="mt-2">
              If a Sentry DSN is configured for the API, unexpected server
              errors are sent to Sentry using a minimized event. The event
              includes the environment, application component, error type,
              generated event ID, and (when available) stack-frame file names,
              function names, and line/column numbers. The integration is
              designed not to send request details, user identity, IP addresses,
              headers, cookies, query strings, request bodies, or exception
              messages. Sentry reporting is disabled when no DSN is configured.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Account emails
            </h2>
            <p className="mt-2">
              When you register, StockFlow sends an email verification link
              through Resend. The link expires after 24 hours and must be used
              before you can sign in. If you request a password reset, StockFlow
              sends a separate one-time reset link that expires after 30
              minutes. Resend processes these messages under its own terms and
              privacy policy. StockFlow does not send routine marketing emails.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              How information is used
            </h2>
            <p className="mt-2">
              The app uses account and workspace information to authenticate
              users, apply shop membership permissions, and provide product,
              inventory, sales, and reporting features. Session and operational
              records support account security, session expiry and revocation,
              troubleshooting, and service operation. Verification tokens are
              used to confirm control of an email address; password-reset tokens
              are used only to process a reset request.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Service providers
            </h2>
            <p className="mt-2">
              The project uses external services for hosting, database
              infrastructure, and (when configured) password-reset email and
              error monitoring. Those providers may process information needed
              to deliver their services under their own privacy terms. Their
              handling and retention practices are governed by their current
              policies, not by this page. Provider-side connection logs and
              retention settings may differ from the application logs described
              above.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Retention, deletion, and security
            </h2>
            <p className="mt-2">
              You can permanently delete a shop from Settings. This removes its
              products, categories, inventory movements, sales, sale items, and
              memberships. You can also delete your account after deleting or
              transferring ownership of every shop. Accounts without retained
              business activity are permanently deleted; accounts referenced by
              sales or stock history are disabled and personal details are
              anonymized so those records remain valid. Sessions are revoked and
              outstanding authentication tokens are removed. These actions
              cannot be undone. Hosting and monitoring providers may have
              separate log-retention periods.
            </p>
            <p className="mt-2">
              The app uses password hashing, server-side session validation,
              HTTP-only session cookies, and access controls. No online service
              can promise absolute security, and this demonstration should not
              be treated as a production system for sensitive records.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Analytics and advertising
            </h2>
            <p className="mt-2">
              The application code does not currently implement an advertising
              network, behavioral advertising profile, or general-purpose
              analytics tracker. This statement does not cover independent
              measurements or logs that hosting and infrastructure providers may
              create to operate and protect their services.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">
              Your choices and questions
            </h2>
            <p className="mt-2">
              You can change your saved theme and selected shop in the app;
              browser local-storage values can also be cleared through your
              browser settings. Signing out revokes the current session. For
              questions about this policy or a request concerning information
              you have entered, use the channels on our{" "}
              <Link
                className="font-semibold text-indigo-700 hover:underline"
                to="/contact"
              >
                Contact page
              </Link>
              . Do not include passwords, reset links, customer records, or
              other personal information in a public issue.\n              You can delete a shop
              from Settings; this permanently removes its products, stock
              movements, sales, and related records. You can also delete your
              account from Settings after deleting or transferring ownership of
              shops. Account deletion revokes sessions and anonymizes personal
              details. Historical shop records may be retained with anonymized
              actor references where needed to preserve business records.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900">Changes</h2>
            <p className="mt-2">
              This policy may be updated when the app's data handling changes.
              The date at the top of this page indicates when this version was
              last revised.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}

export default PrivacyPolicyPage;
