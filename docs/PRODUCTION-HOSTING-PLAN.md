# Hosting and deployment decisions

**Status:** Production hosting decision pending. The current deployment is a development/preview environment and is not approved for business-critical data.

## Current topology

The repository's existing preview topology is documented in [Deployment](DEPLOYMENT.md). It uses Cloudflare Pages for the web application, Render for the API, and Neon PostgreSQL. Provider plan, region, availability, current service state, and database retention must be re-verified in the provider consoles before relying on them; this document is not a live infrastructure inventory.

No separate reviewer/demo application is part of the product architecture. Local test fixtures and automated test data remain part of engineering quality assurance.

## Decisions required before production

| Area                 | Decision required                                                         | Evidence                                       |
| -------------------- | ------------------------------------------------------------------------- | ---------------------------------------------- |
| Hosting and capacity | Select supported web/API plans, region, autoscaling and service ownership | Approved architecture and capacity assumptions |
| Database             | Select production plan, region, HA/PITR and connection strategy           | Provider configuration review                  |
| Domain and TLS       | Assign domain/DNS ownership and enforce HTTPS                             | External TLS and redirect checks               |
| Network access       | Restrict database ingress and use least-privilege credentials             | Network and role review                        |
| Secrets              | Use provider secret stores and documented rotation                        | Secret inventory and access review             |
| Backups              | Define RPO/RTO, independent encrypted backups and retention               | Scheduled backup evidence                      |
| Recovery             | Restore into a new isolated database and validate application invariants  | Timed restore-drill report                     |
| Monitoring           | Configure logs, metrics, Sentry alerts and on-call routing                | Alert delivery test                            |
| Performance          | Set and test realistic latency, throughput and resource targets           | Load-test report                               |
| Operations           | Define deployment, rollback, incident and access-recovery ownership       | Runbook exercise                               |

## Required environment separation

Use distinct Firebase projects or appropriately isolated Firebase environments, PostgreSQL databases, credentials, and service configuration for development, staging, and production. Never reuse production secrets in local development or test automation. Never use a shared developer/test database as a production restore target.

## Production API configuration

At minimum, the API requires:

- `DATABASE_URL`: production PostgreSQL URL for a least-privilege application role.
- `SESSION_SECRET`: unique high-entropy value of at least 64 characters.
- `CLIENT_URL`: exact HTTPS origin of the production frontend.
- `NODE_ENV=production`.
- `FIREBASE_SERVICE_ACCOUNT_JSON`: private Firebase Admin service-account JSON for the matching Firebase project.

Frontend Firebase configuration is public client configuration, but it must be restricted appropriately in Firebase/Google Cloud. Never expose Admin credentials or database connection strings to the browser.

## Go-live policy

Do not infer production readiness from a healthy preview URL, green CI, or a service named "production". Production launch requires all blocking gates in [Production hardening](PRODUCTION-HARDENING.md), including a successful isolated restore drill and verified alert routing.
