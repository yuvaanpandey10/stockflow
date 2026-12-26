# Operations runbook

This runbook describes a safe, provider-neutral release process for StockFlow. It is a procedure, not evidence that backups, hosting, monitoring, or point-in-time recovery have already been configured. Record the chosen hosting provider, database plan, backup job, retention policy, and restore-drill results before a public launch.

## 1. Operational ownership and targets

Before production use, assign an operator who can access the hosting platform, database, secret manager, and private backup storage.

Recommended initial targets for a small retail deployment:

- **Logical backup:** at least once every 24 hours, plus before a risky database migration.
- **Retention:** keep daily backups for 30 days in private storage separate from the application host and primary database account.
- **Recovery point objective (RPO):** up to 24 hours with daily logical backups. A shorter RPO requires provider-supported continuous/WAL archiving or point-in-time recovery (PITR); enable and verify it separately.
- **Recovery time objective (RTO):** set and validate a target with a timed restore drill before launch. Do not promise a value until measured.
- Encrypt backups in transit and at rest. Restrict access to operators, audit access, and never put backup files in the Git repository or public web storage.

The database provider's automated snapshots are useful, but verify their schedule, retention, region, encryption, and restore behavior. A configured backup is not proven until a restore has succeeded.

## 2. Create a PostgreSQL logical backup

Use a trusted machine or controlled backup job with PostgreSQL client tools compatible with the server version. Load `DATABASE_URL` from the deployment secret manager or a protected environment file; never paste credentials into a command, commit them, or print them in CI logs.

The following Bash example creates a custom-format dump. The destination directory must be private and have restrictive permissions.

```bash
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL must be provided securely}"
BACKUP_DIR="${BACKUP_DIR:-./private-backups}"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/stockflow-$(date -u +%Y%m%dT%H%M%SZ).dump"

umask 077
pg_dump --format=custom --no-owner --file="$BACKUP_FILE" "$DATABASE_URL"
pg_restore --list "$BACKUP_FILE" >/dev/null
sha256sum "$BACKUP_FILE" > "$BACKUP_FILE.sha256"
```

After creation, upload the dump and checksum to encrypted, access-controlled backup storage. Verify the uploaded object and checksum, then apply the retention policy. Alert an operator if a scheduled backup or verification fails. Do not treat a local file on the application host as a backup.

For PowerShell, set `$env:DATABASE_URL` through a protected session and run:

```powershell
$ErrorActionPreference = "Stop"
if (-not $env:DATABASE_URL) { throw "DATABASE_URL must be provided securely" }
$backupDir = ".\private-backups"
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null
$backupFile = Join-Path $backupDir ("stockflow-{0}.dump" -f (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ"))
pg_dump --format=custom --no-owner --file="$backupFile" "$env:DATABASE_URL"
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed" }
pg_restore --list "$backupFile" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Backup archive validation failed" }
Get-FileHash -Algorithm SHA256 "$backupFile" | Format-List
```

Transfer the resulting file and checksum to the configured private backup store. Keep credentials out of PowerShell history and logs.

## 3. Restore and verify a backup

Restore into a **new, isolated database** first. Never test a restore by overwriting the live production database. Obtain the selected dump from private backup storage, verify its checksum, and ensure the target database is empty and is not the production database.

Example (Bash):

```bash
set -euo pipefail
: "${RESTORE_DATABASE_URL:?Use a new, isolated restore database}"
: "${BACKUP_FILE:?Point to the downloaded backup archive}"
pg_restore --list "$BACKUP_FILE" >/dev/null
pg_restore --no-owner --no-privileges --exit-on-error \
  --dbname="$RESTORE_DATABASE_URL" "$BACKUP_FILE"
```

For a non-empty disposable restore target only, an operator may recreate the database before restoring. Confirm the target host and database name independently before any destructive command.

After restore:

1. Run the repository's committed migrations only if the recovery procedure requires bringing the restored schema to the intended application version. Inspect migration state first; do not blindly replay migrations.
2. Start the API against the isolated restored database and confirm `GET /api/health` and `GET /api/health/ready`.
3. Verify representative shops, memberships, products, stock movements, and sales using authorized test accounts. Compare key row counts and business totals with backup-time records where available.
4. Run API integration tests against the restored database and confirm tenant boundaries remain enforced.
5. Record backup timestamp, restore duration, application/schema version, verification results, and any data loss window.

A restore drill must be completed and recorded before launch, then repeated on a defined schedule (at least quarterly is a reasonable starting point) and after material database or provider changes. PITR must be tested separately if enabled.

## 4. Production configuration and deployment

StockFlow is a pnpm monorepo. Deploy the web application and API using the selected hosting provider's supported Node.js runtime and build pipeline, and use a managed PostgreSQL service or an equivalently operated database. The provider is intentionally not prescribed here.

Configure secrets in the hosting platform's secret manager, not in source control or build artifacts:

- `DATABASE_URL`: production PostgreSQL connection URL.
- `SESSION_SECRET`: unique, high-entropy value of at least 32 characters; never reuse the local example.
- `CLIENT_URL`: exact HTTPS origin of the deployed web application.\n- `RESEND_API_KEY`: Resend API credential used by the API to send password-reset email.\n- `AUTH_EMAIL_FROM`: sender identity on a domain verified with Resend.
- `NODE_ENV=production` and the provider-assigned `PORT` where applicable.

Use separate credentials and databases for preview/staging and production. Restrict database network access to the API and approved operator paths. Enforce HTTPS at the edge, secure cookies, trusted origins, and production CORS settings. Do not expose database credentials to the browser.

Release sequence:

1. Review the PR and confirm all required GitHub checks pass. Resolve CodeQL, dependency, and secret-scanning findings before release.
2. Build immutable web and API artifacts from the exact commit intended for release. Record the commit SHA.
3. Apply the release's database migrations to staging, deploy the matching application, and run readiness checks plus critical browser/API smoke tests.
4. Take and verify a pre-deployment database backup. Confirm the latest scheduled backup is present in off-host storage.
5. Apply backward-compatible production migrations using the repository's migration command: `pnpm --filter @stockflow/api db:migrate`. Do not use `db:push` against production or shared databases.
6. Deploy the API and web artifacts from the same release commit. Supply runtime secrets through the secret manager.
7. Verify `/api/health` (process liveness), `/api/health/ready` (database readiness), sign-in, shop access, product listing, stock receipt, and sale checkout. Inspect error monitoring and structured logs without exposing secrets or personal data.
8. Record the release commit, migration version, deployment time, smoke-test result, and operator.

The health endpoints are signals, not a substitute for end-to-end verification. Do not route production traffic to an instance until readiness succeeds.

## 5. Rollback

Prefer rolling the application artifact back to the last known-good commit while keeping the database schema compatible. Database migrations should be additive and backward-compatible where possible (expand/contract): add new nullable columns or tables first, deploy compatible code, backfill safely, and remove obsolete schema only in a later release after old code is no longer running.

- Stop or pause a rollout if readiness fails, critical smoke tests fail, or error rates materially increase.
- Redeploy the previous known-good web/API artifacts and verify health, readiness, authentication, and a representative read/write workflow.
- Do **not** assume application rollback reverses database migrations. Do not run ad-hoc destructive SQL or blindly restore an old backup over live data.
- If a migration is destructive or data corruption is suspected, stop writes and escalate to the database operator. Choose a recovery point with an explicit assessment of lost writes, restore into a separate database first, validate it, and execute a documented cutover plan.
- After recovery, preserve logs and evidence, identify the cause, and create a corrective migration or fix before retrying the release.

Every production release must have a named rollback owner and a documented recovery decision before deployment.

## 6. Operational records

Maintain a restricted operations record containing:

- Hosting and database provider/plan, regions, and responsible operators.
- Backup schedule, last successful backup, retention expiry, encryption, and storage location (never credentials).
- PITR/WAL archive status and tested recovery window, if supported.
- Latest restore-drill date, source backup, measured restore time, verification evidence, and issues.
- Release commit, migration version, deployment and rollback timestamps, and smoke-test results.

Do not mark backup/restore or deployment readiness complete until the actual provider configuration and a successful restore drill have been independently verified.

## 7. Privacy-first error monitoring

StockFlow can report unexpected API 5xx failures to a Sentry project when `SENTRY_DSN` is configured. The integration is disabled when the variable is absent and sends events asynchronously so a monitoring outage cannot delay or fail an API response.

1. Create a Sentry project for the Node.js API and copy its project DSN.
2. Store the DSN as `SENTRY_DSN` in the deployment secret manager. Do not commit a real DSN or paste it into logs/issues.
3. Confirm the DSN uses HTTPS and that the API host can make outbound HTTPS requests to the Sentry ingest endpoint.
4. Configure least-privilege project access, an appropriate event-retention period, and alert rules for new unhandled API errors and sustained error spikes.
5. Trigger a synthetic, non-sensitive 5xx in a staging environment and confirm the event arrives. Verify that the event contains only a generic error description, sanitized error type, source basenames/line numbers, environment, and component tag.
6. Confirm no request URL, query string, body, headers, cookies, IP address, user identity, or original exception message is present. Keep Sentry's server-side data scrubbing enabled as an additional layer.

### Recommended initial alert policy

Create these two project-level alerts for the API project. Treat the thresholds below as conservative starting values for a small deployment; review them against real traffic after launch.

- **New unhandled API error:** when a new issue is first seen in the production environment, notify the on-call operator immediately.
- **Sustained API error spike:** when more than 5 error events occur in 5 minutes in the production environment, notify the on-call operator. Group repeated events by issue to avoid notification floods.

For both alerts:

- Filter to the production environment and the `stockflow-api` component where the alert type supports those filters. Keep staging events separate so synthetic tests do not page the production operator.
- Route notifications to a monitored team channel or on-call destination, and add a named owner plus a backup contact. Do not route alerts only to an unattended personal inbox.
- Use a short evaluation window for new issues and a sustained threshold for spikes. Tune the spike threshold after observing normal traffic; do not silently disable alerts to reduce noise.
- Grant project access only to operators who need it. Use the least-privilege roles available, require strong account security, and review membership when responsibilities change.
- Set event retention to the shortest period that still meets incident-response and operational needs and is supported by the Sentry plan. Confirm server-side data scrubbing and avoid enabling request, user, IP, or default PII collection for this integration.

### Alert and event acceptance test

In staging, trigger one controlled synthetic API 5xx using a non-sensitive test operation or a temporary test-only mechanism that is not exposed in production. Do not add a public production crash route. Confirm all of the following:

1. The event appears in the intended Sentry project with the staging environment and `stockflow-api` component.
2. The new-issue alert fires and reaches the configured notification destination.
3. Repeated synthetic events exercise the spike rule and generate the expected notification without an uncontrolled alert storm.
4. The event contains the generic description and sanitized error type only; inspect the event payload and confirm request data, credentials, personal data, IP address, and the original exception message are absent.
5. The operator acknowledges the notification and can open the issue using their assigned access level.

Record the date, tested environment, alert names and thresholds, notification destination, event/issue reference (not the DSN), recipient acknowledgement, and privacy inspection result in the restricted operations record. Remove any temporary test mechanism immediately after the test. If Sentry access, a staging DSN, or an authorized notification destination is unavailable, leave this acceptance item open rather than marking monitoring as validated.

This integration intentionally avoids sending request/user context and exception messages because those may contain credentials or customer data. The Sentry DSN is an ingest identifier, not a substitute for access controls. A successful code integration does not mean alert routing or production monitoring has been validated.

## 8. StockFlow Sentry setup and staging verification record (2026-12-25)

The following setup and staging verification steps were completed:

- Created the Sentry organization and the `stockflow-api` Node.js/Express project with Error Monitoring enabled.
- Configured the Render staging API service with the Sentry DSN and `SENTRY_ENVIRONMENT=staging`. The DSN is intentionally not recorded here.
- Corrected the envelope endpoint path in the API integration; the fix was merged after required CI checks passed and deployed to the isolated staging service.
- Triggered a controlled malformed-JSON request against the staging API. The API returned the expected HTTP 500, and Sentry accepted the event envelope with HTTP 200.
- Confirmed the resulting `SyntaxError` / `Unhandled API error` event appeared in the `stockflow-api` project with environment `staging` and the `stockflow-api` component.
- Reviewed the event's visible Tags and Context sections. The reviewed details included component, environment, exception interface, error level, approximate geography, and trace/span metadata. No credentials, tokens, cookies, email address, or raw IP address were observed in the sections reviewed. This is a manual review of the visible event details, not a substitute for a full payload audit.
- The operator confirmed receipt of a new Sentry alert notification for the staging test.
- Reviewed Sentry organization membership: the operator reported that their account was the only listed member and held the Owner role.

Issue #100 records completion of the staging event-capture, visible-context review, alert-notification, and membership checks. No DSN or secret values are recorded here.

### Remaining production monitoring work

- Review the saved alert rule's exact trigger, project/environment filters, and recipient configuration to confirm it targets production issues as intended. Receipt of the staging notification confirms a notification was delivered, but does not by itself prove the production alert policy is correctly filtered.
- Verify the sustained-error-spike alert behavior and tune thresholds against observed traffic before production launch.
- Confirm production event retention, server-side data scrubbing, and least-privilege access requirements.
- Keep production monitoring acceptance open until those production-specific checks are completed. Do not create a public production crash route or use customer data for testing.
