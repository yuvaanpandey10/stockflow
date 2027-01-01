# Production hardening and release gates

**Status:** In progress. StockFlow is not approved for production workloads until the blocking controls below have evidence and an owner.

This checklist distinguishes implemented application controls from provider configuration and operational evidence. A passing build, green CI, or successful preview deployment is not proof of production readiness.

## Implemented application controls

- [x] Structured API request/error logging with request IDs and minimized Sentry event reporting when configured.
- [x] Firebase identity verification and PostgreSQL-backed HTTP-only application sessions.
- [x] Trusted-Origin checks, credentialed CORS restricted to the configured frontend origin, and security headers.
- [x] Rate limits on authentication and other sensitive operations.
- [x] Server-side organization membership and role authorization.
- [x] Transactional sale and inventory writes, stock-ledger history, idempotency and concurrency tests.
- [x] Shared request validation and API contracts.
- [x] Responsive browser coverage for the principal application workflows and loading/empty/error states.
- [x] Automated accessibility checks and keyboard/focus assertions in browser suites.

## Blocking release gates

- [ ] Review and resolve all open CodeQL alerts; record accepted risks with rationale and expiry.
- [ ] Review dependency alerts and update vulnerable direct/transitive dependencies.
- [ ] Confirm GitHub secret scanning and push protection are enabled; investigate historical findings and rotate any exposed credentials.
- [ ] Configure production secrets in the selected provider's secret manager and verify access boundaries.
- [ ] Approve the production web/API/database topology, region, capacity, scaling, and network ingress rules.
- [ ] Configure the production domain, HTTPS, exact trusted Origin, CORS, and cookie behavior; verify cross-origin session renewal in supported browsers.
- [ ] Configure independent encrypted database backups, retention, monitoring, and restore access.
- [ ] Complete and record a restore drill against an isolated database; verify row counts and business invariants.
- [ ] Configure production Sentry project, alert routing, retention, access controls, and data scrubbing; verify an authorized production-like event.
- [ ] Define and measure API latency, error-rate, availability, and resource-use baselines under representative load.
- [ ] Record manual keyboard-only, screen-reader, mobile/tablet, and browser/OS evidence in the accessibility release checklist.
- [ ] Verify email sender/domain, Firebase authorized domains, OAuth/API restrictions, and account recovery flows.
- [ ] Verify file upload limits, content-type enforcement, object access policy, and cleanup behavior.
- [ ] Complete incident response, credential rotation, deployment rollback, and operator access-recovery exercises.
- [ ] Confirm privacy policy, terms, data retention/deletion behavior, support contact, and legal obligations for the launch jurisdictions.

## Release decision

The release owner should attach evidence for each gate and record the final decision. Do not mark a gate complete based solely on documentation or an unverified configuration claim. Production approval requires a successful restore drill and verified production monitoring at minimum, in addition to security, access, and deployment checks.
