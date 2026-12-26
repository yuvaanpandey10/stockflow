# StockFlow hosting and deployment plan

**Status:** portfolio/demo only. Production deployment is not approved.

This plan records the current low-cost demonstration setup and the decisions that must be completed before StockFlow can accept real customer or business data. It does not authorize provider changes, paid upgrades, DNS changes, database changes, or a production deployment.

## 1. Current portfolio/demo hosting

The currently verified demo endpoints are:

- **Web:** https://stockflow-demo-web.onrender.com
- **API:** https://stockflow-demo-api-h4ji.onrender.com
- **API readiness:** https://stockflow-demo-api-h4ji.onrender.com/api/health/ready
- **Database:** isolated Neon project and database named `stockflow_demo`.

The demo services use free-tier hosting and fictional demo data. They are for portfolio review and demonstration only; free-tier availability, sleep/cold-start behavior, resource limits, and provider retention are not production service guarantees.

The existing Cloudflare Pages integration is used for repository preview builds. A Pages preview URL is not an approved production hostname.

## 2. Production decisions still open

| Area                        | Current decision                                          | Required before production                                                                                            |
| --------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Hosting budget and capacity | Paid hosting deferred; no upgrades authorized             | Choose a sustainable plan based on expected users, traffic, uptime, and support requirements                          |
| Web/API providers           | Current Render services are demo-only                     | Confirm production service ownership, region, scaling, health checks, and deployment controls                         |
| Database                    | Current Neon Free project is demo-only                    | Select a production database plan, region, capacity, availability, and restricted network access                      |
| Domain and DNS              | No custom domain is owned or planned now                  | Choose a domain owner and registrar/DNS operator; configure HTTPS only after approval                                 |
| Operator                    | Project owner intends to operate web, API, and database   | Confirm access recovery, incident response, and a backup operator/contact                                             |
| Backups and recovery        | Deferred; see Issue #102                                  | Approve retention and recovery objectives, configure independent backups/PITR, and complete an isolated restore drill |
| Monitoring                  | Staging Sentry event and notification verified            | Verify production alert filters, recipients, retention, data scrubbing, and an authorized production smoke test       |
| Security                    | Application-level origin, cookie, and secret checks exist | Verify provider-side secrets, restricted database ingress, least-privilege access, and security scanning settings     |

Do not infer production readiness from the demo service names, a branch named `production`, a passing CI run, or a healthy demo endpoint.

## 3. Configuration and secret ownership

Keep all secret values in the selected provider's secret manager. Never commit or copy values into issues, pull requests, screenshots, logs, or this document.

The production API will need, at minimum:

- `DATABASE_URL`: production PostgreSQL connection string using a dedicated least-privilege application role.
- `SESSION_SECRET`: unique high-entropy secret of at least 32 characters.
- `CLIENT_URL`: exact HTTPS origin of the approved production frontend.
- `NODE_ENV=production`.
- `SENTRY_DSN`: optional until production monitoring is approved and verified.

The frontend's API proxy, if used, must target the approved HTTPS API origin. Browser code must never receive database credentials or server-only secrets.

Use separate projects/databases and credentials for demo, staging, and production. Restrict database ingress to the API and approved operator paths using a network control supported by the selected plans. The current demo database's public network posture is not an acceptable production design.

## 4. Required application security settings

Before production:

1. Set `CLIENT_URL` to the exact HTTPS frontend origin; do not use wildcard origins.
2. Verify credentialed CORS and trusted-origin checks against that exact origin.
3. Verify production cookies are Secure, HttpOnly, host-only, and use the production SameSite policy required by the deployment topology.
4. Store API and database secrets only in provider secret stores; rotate any value found in source control or logs.
5. Use a dedicated database role with only the privileges required by the application.
6. Enable repository secret scanning and push protection, review CodeQL/dependency alerts, and resolve release-blocking findings.
7. Verify rate limits, registration/demo-mode behavior, tenant isolation, and privacy-minimized monitoring in the production configuration.

These are acceptance checks, not claims that provider-side production configuration is already complete.

## 5. Release sequence (only after approval)

1. Resolve Issue #102: select the backup/PITR strategy, retention, RPO/RTO, and responsible operator; configure it only after approval; restore into a separate isolated database and record a successful drill.
2. Select and approve production providers, plans, regions, domain/DNS owner, database ingress design, and operating budget.
3. Create isolated production resources and configure secrets directly in provider dashboards.
4. Verify provider-side access controls, HTTPS, CORS, cookies, trusted origins, monitoring, and backup status without exposing secret values.
5. Review the exact release commit and require all mandatory GitHub checks to pass.
6. Build immutable web and API artifacts from that commit.
7. Apply committed migrations to staging, deploy matching artifacts, and run readiness and end-to-end smoke tests.
8. Take and verify the approved pre-deployment backup.
9. Apply production migrations with `pnpm --filter @stockflow/api db:migrate`; never use `db:push` against a shared or production database.
10. Deploy API and web artifacts from the same commit. Verify `/api/health`, `/api/health/ready`, sign-in, tenant access, product listing, stock receipt, and sale checkout.
11. Confirm production alerts and logs are functioning without collecting credentials or unnecessary personal data. Record the commit, migration version, operator, deployment time, and smoke-test result.

## 6. Rollback

- Stop the rollout if readiness fails, authentication breaks, critical workflows fail, or error rates materially increase.
- Roll back web/API artifacts to the last known-good compatible commit.
- Do not assume an application rollback reverses database migrations.
- Do not run destructive SQL or restore an old backup over the live database as an improvised rollback.
- For suspected data corruption or an incompatible migration, stop writes, preserve evidence, restore into a separate database, validate it, and use an explicitly approved cutover plan.
- Record the decision, operator, affected commit/migration, recovery point, and validation results.

## 7. Launch blockers

Production remains blocked until all of the following are explicitly accepted:

- [ ] Production hosting tier, capacity, provider ownership, and operating budget approved.
- [ ] Production database selected with restricted ingress and dedicated credentials.
- [ ] Domain/DNS owner selected and production HTTPS verified.
- [ ] Production secrets configured and provider access reviewed.
- [ ] Backup/PITR strategy approved and isolated restore drill passed (Issue #102).
- [ ] Production monitoring, alert routing, retention, and privacy checks passed.
- [ ] Security and accessibility release checks reviewed and recorded.
- [ ] Staging migration, smoke tests, rollback rehearsal, and production release approval completed.

Until then, continue using the existing free-tier setup only as a fictional-data portfolio/demo environment. Do not upgrade plans, buy a domain, change provider settings, or deploy to production as part of this documentation task.
