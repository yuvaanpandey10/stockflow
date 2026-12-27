# Production hardening

This document tracks operational controls required before StockFlow is exposed as a public production service. A passing application build is not, by itself, production readiness.

## Application security controls

- **Input validation:** API request bodies, query filters, and resource identifiers are validated with Zod before database operations. Keep schemas bounded (string lengths, numeric ranges, pagination limits, and array sizes) and validate every new route parameter.
- **Request throttling:** all `/api/v1` routes have a 300-request per 15-minute IP-based ceiling; login/registration and password-reset routes have stricter endpoint-specific limits. The built-in limiter store is process-local: configure a shared store before scaling the API horizontally so limits apply across instances.
- **Sessions:** opaque 256-bit random tokens are stored only as HMAC-SHA-256 hashes, expire after seven days, and support revocation. Production cookies are HttpOnly, Secure, SameSite=None, host-prefixed, and scoped to `/`; production requires a unique `SESSION_SECRET` of at least 32 characters.
- **Secret hygiene:** `.env` and `.env.*` are ignored (except `.env.example`), and CI runs Gitleaks against the full checkout history. The example environment file contains placeholders only. Rotate any credential found in Git history; deleting a file does not invalidate an exposed secret.

## Automated security checks

- **GitHub Actions token permissions:** the main CI workflow explicitly grants only `contents: read` and `pull-requests: read`. Do not add write permissions to pull-request CI unless a narrowly scoped job and documented need require them.

- **CodeQL:** analyzes the TypeScript/JavaScript code on pull requests and pushes to `main`, with a weekly scheduled scan. Findings must be triaged; a clean workflow run does not prove the absence of vulnerabilities.
- **Dependency review:** checks pull-request dependency changes and fails on high-severity known vulnerabilities.
- **Dependabot:** proposes weekly updates for pnpm workspace dependencies and GitHub Actions.
- **Secret protection:** the repository owner must confirm GitHub secret scanning and push protection are enabled in repository security settings. Never add secrets to source control; rotate any credential that is exposed.

## Release-readiness checklist

- [x] Emit structured request-completion and error logs with request IDs; return the request ID in API responses.

- [ ] Review and resolve all CodeQL alerts.
- [ ] Review dependency alerts and keep direct/transitive dependencies updated.
- [ ] Confirm secret scanning and push protection are enabled; investigate historical findings.
- [x] Add browser-level tests for owner onboarding, product creation, stock receipt, and sale creation.
- [x] Verify tenant isolation, role restrictions, shop-scoped sale idempotency, transaction rollback, and concurrent stock deduction against PostgreSQL (covered by the PostgreSQL workflow and idempotency integration tests; required CI checks pass).
- [ ] Configure production secrets outside GitHub source control.
- [ ] Configure HTTPS, trusted web origins, secure cookies, and production CORS settings.
- [x] Integrate privacy-minimized Sentry server error reporting (optional `SENTRY_DSN`; no request/user data or exception messages are sent).
- [x] Verify Sentry project access controls, an application-generated staging event, privacy-minimized event context, and alert notification (2026-12-25; issue #100). Production alerting/retention configuration and production-event validation remain outstanding.
- [x] Document backup frequency, retention recommendations, restore steps, and deployment/rollback procedures in [the operations runbook](OPERATIONS.md).
- [ ] **DEFERRED (maintainer decision, 2026-12-24):** Provider-managed backups/PITR and a database restore drill are intentionally not being configured in the current work. No production snapshot or restore test was performed. This remains a mandatory production-launch gate; revisit when an appropriate backup plan and restore-test environment are available.
- [x] Maintainer-reported manual keyboard-only, screen-reader, and mobile/tablet responsive checks completed (2026-12-24). The browser/OS/assistive-technology versions and per-workflow results are still missing from the [manual accessibility release checklist](ACCESSIBILITY-MANUAL-TEST-PLAN.md); record that evidence before production acceptance.

## Deployment gate

Do not describe StockFlow as production-ready until the release-readiness checklist has been completed and the production environment has been exercised with non-sensitive test data. The current project remains a development/portfolio application until then.
