# StockFlow development roadmap

**Status:** Core application workflows are implemented; production validation and operational release work remain in progress.  
**Last reviewed:** 2027-01-01

The roadmap reflects the current product direction. A completed feature means the behavior exists in the application and has relevant automated coverage; it does not imply that production operations have been approved.

## Delivered application capabilities

- [x] Multi-tenant organizations, membership and owner/staff authorization.
- [x] Firebase email/password identity, email verification, password recovery, and server-side application sessions.
- [x] Product and category management, search, pagination, sorting, and archiving.
- [x] Inventory receipts, adjustments, stock-out movements, and movement history.
- [x] Transactional multi-item sales, idempotency, stock deduction, cancellation, and compensating movements.
- [x] Dashboard summaries, low-stock indicators, recent activity, and date-range reports/CSV export.
- [x] Shop settings, business profile, invoice/receipt defaults, logo upload, team invitations, role changes, and member suspension.
- [x] Responsive public and authenticated experiences, including loading, empty, and error states.
- [x] API, browser, responsive, and accessibility automation in CI.

## Priority 1 — Production safety and operations

- [ ] Select and approve production hosting, database tier, region, capacity, and network boundaries.
- [ ] Establish encrypted off-provider backups and retention.
- [ ] Complete a timed restore drill and validate tenant, stock-ledger, and sales invariants.
- [ ] Configure production monitoring, actionable alert routing, and incident ownership.
- [ ] Review CodeQL, dependency, and secret-scanning findings.
- [ ] Verify Firebase production configuration, authorized domains, API restrictions, sender configuration, and account recovery.
- [ ] Verify R2 upload policy, object access, file constraints, and lifecycle/cleanup.
- [ ] Complete production load/performance testing and establish service objectives.
- [ ] Exercise deployment rollback, migration compatibility, and credential rotation.
- [ ] Complete manual accessibility evidence and legal/privacy review.

## Priority 2 — Product completeness

- [ ] Validate workflows with representative retail operators and convert feedback into prioritized requirements.
- [ ] Evaluate configurable staff permissions and more granular role capabilities.
- [ ] Evaluate multi-location inventory and transfer workflows.
- [ ] Evaluate supplier, purchasing, and receiving workflows.
- [ ] Evaluate barcode and label workflows.
- [ ] Define audit/event history requirements beyond the inventory movement ledger.
- [ ] Evaluate additional export and reporting needs.

## Priority 3 — Scale and maintainability

- [ ] Add performance budgets and repeatable load tests for key API paths.
- [ ] Review query plans and indexes using production-like data volumes.
- [ ] Define operational dashboards for database pool health, queueing, API latency, and error rates.
- [ ] Review background job requirements before introducing asynchronous infrastructure.
- [ ] Establish dependency update and security response SLAs.

## Definition of done

A capability is complete only when acceptance criteria, authorization, error handling, accessibility, automated tests, documentation, and observability appropriate to its risk are covered. Production release is a separate decision governed by [Production hardening](PRODUCTION-HARDENING.md).
