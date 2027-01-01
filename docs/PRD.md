# StockFlow — Product Requirements Document

- **Status:** First-release core scope approved (2026-12-24)
- **Product:** StockFlow
- **Document owner:** Project maintainer
- **Last updated:** 2026-12-24

## 1. Product summary

StockFlow is a browser-based inventory and sales management application for small retail businesses. It helps an owner maintain a product catalogue, track stock changes, record sales, and give staff appropriately limited access.

The approved first release is a focused single-business workflow with multi-tenant foundations. Its core scope is: user login and shop creation; product management; stock management; sales and checkout; and dashboard and reports. Each shop's records must be inaccessible to users who are not members of that shop.

### Current implementation status (reviewed 2027-01-01)

The current application includes Firebase email/password authentication, email verification and password recovery; PostgreSQL-backed application sessions; organization creation and membership; owner/staff access controls; categories and products; stock receipts, adjustments and movement history; transactional sale checkout and owner cancellation; dashboard summaries and activity; date-range reporting and CSV export; shop profile/settings; team invitations and role management; account/workspace lifecycle controls; and responsive public and authenticated experiences.

The dashboard activity feed is derived from inventory movements and is not a general-purpose audit log. Product archive preserves historical references. Sale cancellation records compensating inventory movements rather than deleting the original sale. Consult the [HTTP API reference](API.md) for the current route and permission contract. Operational production launch gates are tracked separately in [Production hardening](PRODUCTION-HARDENING.md).

## 2. Problem statement

Small shops may rely on spreadsheets, paper notes, or disconnected tools to track what they sell and what remains in stock. This makes it difficult to answer basic operational questions: What is available? What changed? Who changed it? What did we sell today? StockFlow provides one auditable place for those workflows.

## 3. Target users

### Primary: Shop owner

- Owns the workspace and is accountable for its data.
- Creates the product catalogue and opening stock.
- Records or reviews sales and stock adjustments.
- Manages staff access and reviews business activity.

### Secondary: Shop staff

- Uses the system to look up products and record permitted sales or stock activity.
- Must not access owner-only controls or another shop's data.

### Operations and business administrator

- Owns service configuration, access reviews, operational readiness, and data protection.
- Needs reliable deployment, monitoring, backup, recovery, and incident procedures.
- Must be able to verify service health without gaining unnecessary access to customer business data.

## 4. Product scope

StockFlow is intended to support day-to-day retail operations through these connected capabilities:

1. Identity, account recovery, organization creation, and member access.
2. Product catalogue and category management.
3. Inventory receipts, adjustments, stock-out records, and movement history.
4. Multi-item sales, checkout, receipts/invoices, and cancellation with compensating stock movements.
5. Dashboard, activity feed, reporting, and CSV export.
6. Business profile, shop preferences, team invitations, and account/workspace lifecycle controls.

The application does not process online card payments or provide accounting, tax filing, payroll, full ERP, multi-warehouse transfers, procurement automation, or native mobile applications. Those are separate product decisions.

## 5. Roles and permissions

| Capability                                         | Owner | Staff |
| -------------------------------------------------- | :---: | :---: |
| View dashboard, products, stock, sales and reports |  Yes  |  Yes  |
| Create/update/archive products and categories      |  Yes  |  No   |
| Record sales and view sales history                |  Yes  |  Yes  |
| Receive or adjust stock                            |  Yes  |  No   |
| View inventory movement history and activity       |  Yes  |  Yes  |
| Manage shop settings and business documents        |  Yes  |  No   |
| Invite, change role, or suspend members            |  Yes  |  No   |
| Delete the shop                                    |  Yes  |  No   |

The API is authoritative for role checks. UI visibility is not an authorization boundary. Verify exact route permissions in [API reference](API.md).

## 6. Core user journeys

### Owner onboarding

1. Create an account through Firebase Authentication.
2. Verify the email address and complete sign-in.
3. Exchange the Firebase identity token for a StockFlow application session.
4. Create a shop; the API creates the owner membership transactionally.
5. Add categories, products, and opening stock.

### Inventory control

1. Select a product in the active shop.
2. Record a receipt, adjustment, or stock-out with a reason.
3. The API validates role, quantity, and product ownership.
4. The product balance and immutable movement record are written in one transaction.

### Checkout and sale history

1. A permitted member selects products and quantities.
2. The API loads authoritative prices and checks stock within a transaction.
3. Sale, line-item snapshots, stock decrements, and movements are committed atomically.
4. Owners can cancel a sale; the original sale remains and stock is restored through compensating movements.

### Team access

1. An owner invites a staff member by email.
2. The recipient signs in with the matching verified email and accepts the single-use invitation.
3. The owner can change the member role or suspend access.

## 7. Business and data invariants

- Every tenant-owned operation is scoped to an organization and requires active membership.
- Prices and totals use integer minor units and a shop currency; clients do not supply authoritative checkout prices.
- Stock quantities are whole numbers and cannot become negative.
- Product balance changes and movement-ledger inserts are transactional.
- Completed sale snapshots preserve product names, SKUs, prices, and currency for historical display.
- Sale creation is idempotent and protected against concurrent overselling.
- Product archiving preserves historical sale and movement references.
- Corrections are recorded as new movements; inventory history is not silently rewritten.
- Account and organization deletion preserve required historical references according to the implemented retention safeguards.

## 8. User experience requirements

- Responsive layouts for desktop, tablet, mobile, and landscape viewport sizes.
- Data-heavy pages provide loading, empty, error, and populated states.
- Forms provide inline validation and clear server-error feedback.
- Destructive actions require confirmation and explain their impact.
- Keyboard navigation, visible focus, semantic labels, and non-color status communication.
- Target WCAG 2.2 AA; automated checks are supplemented by documented manual assistive-technology testing.

## 9. Non-functional requirements

### Security

- Firebase token verification and server-side session validation.
- Tenant and role authorization on every protected operation.
- Runtime validation at API boundaries and parameterized database access.
- Trusted-Origin checks, restricted CORS, secure cookies, security headers, and abuse-sensitive rate limits.
- Secrets held in provider secret stores and excluded from logs and client bundles.

### Reliability and integrity

- Database constraints for durable invariants.
- Transactions for multi-record business writes.
- Idempotency for retryable checkout operations.
- Structured logs with request correlation IDs.
- Reviewed, forward-compatible schema migrations.

### Performance

- Establish measurable p95 latency and throughput targets from representative production-like workloads.
- Avoid unbounded collection endpoints; use pagination and query-specific indexes.
- Validate expensive query plans and database connection-pool behavior before launch.

## 10. Success criteria

Product success should be measured by successful completion of real retail workflows, accurate stock reconciliation, low operational error rates, reliable access control, and feedback from representative shop owners and staff. Do not use seeded reviewer activity as evidence of customer adoption.

Production success additionally requires verified backups and recovery, actionable monitoring, security review, operational ownership, and a documented release decision. See [Production hardening](PRODUCTION-HARDENING.md).

## 11. Open product decisions

- Configurable staff permissions beyond the current owner/staff model.
- Multi-location stock and transfers.
- Supplier and purchasing workflows.
- Barcode and label support.
- Audit/event history beyond the inventory-derived activity feed.
- Additional reporting, exports, and integrations.
