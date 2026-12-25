# StockFlow — Product Requirements Document

- **Status:** First-release core scope approved (2026-12-24)
- **Product:** StockFlow
- **Document owner:** Project maintainer
- **Last updated:** 2026-12-25

> **Implementation status:** This document records product goals as well as implemented behavior. Requirements explicitly marked *planned* are not available in the current API/UI. The current implementation boundary is summarized in [the HTTP API reference](API.md) and [the development roadmap](DEVELOPMENT-ROADMAP.md).

## 1. Product summary

StockFlow is a browser-based inventory and sales management application for small retail businesses. It helps an owner maintain a product catalogue, track stock changes, record sales, and give staff appropriately limited access.

The approved first release is a focused single-business workflow with multi-tenant foundations. Its core scope is: user login and shop creation; product management; stock management; sales and checkout; and dashboard and reports. Each shop's records must be inaccessible to users who are not members of that shop.

## 2. Problem statement

Small shops may rely on spreadsheets, paper notes, or disconnected tools to track what they sell and what remains in stock. This makes it difficult to answer basic operational questions: What is available? What changed? Who changed it? What did we sell today? StockFlow provides one auditable place for those workflows.

## 3. Target users

### Primary: Shop owner

- Owns the workspace and is accountable for its data.
- Creates the product catalogue and opening stock.
- Records or reviews sales and stock adjustments.
- The intended owner role includes managing staff access and reviewing business activity; member management and a general activity log are not exposed by the current API.

### Secondary: Shop staff

- Uses the system to look up products and record permitted sales or stock activity.
- Must not access owner-only controls or another shop's data.

### Portfolio reviewer / evaluator

- The intended portfolio experience includes a seeded demo workspace and a clear path to explore the product. **Current state:** no seeded reviewer workspace or shared demo credentials are provided; use the self-service walkthrough in the README.
- Needs evidence of implementation quality in source code, tests, documentation, and CI.

## 4. Goals and non-goals

### Approved first-release scope (maintainer-approved 2026-12-24)

The first release is limited to these five core feature areas:

1. **Login and shop creation:** users can register, sign in, and create a shop workspace.
2. **Product management:** owners can manage categories and products.
3. **Stock management:** authorized users can record stock receipts, deductions, and corrections with a reason.
4. **Sales and checkout:** authorized users can record multi-product sales; successful sales decrease stock atomically and create an audit trail.
5. **Dashboard and reports:** a shop can review sales, stock, low-stock products, and key activity.

The existing server-side shop-membership and role-authorization requirements remain security constraints for these workflows. This approval confirms the five feature areas above; it does not approve production deployment or change operational launch gates.

Account email verification, password reset, member invitations/management, and a dedicated reviewer/demo-login flow are not part of this approved core feature list. Revisit them as separate scope decisions rather than treating them as release blockers by assumption.

The app must remain responsive, accessible, tested, documented, and deployable.

### Explicit non-goals for the first release

- Online payment processing or storing payment card data.
- Accounting, tax filing, payroll, or full ERP functionality.
- Multi-warehouse transfers and complex inventory valuation.
- Supplier purchase orders and procurement automation.
- Barcode hardware integration.
- Native mobile applications.
- Microservices or event streaming infrastructure.

These can be considered after the core stock and sales workflows are reliable.

## 5. Roles and permissions

| Capability                            | Owner | Admin | Manager | Staff |
| ------------------------------------- | :---: | :---: | :-----: | :---: |
| View shop dashboard                   |  Yes  |  Yes  |   Yes   |  Yes  |
| View products and stock               |  Yes  |  Yes  |   Yes   |  Yes  |
| Create/update products and categories |  Yes  |  Yes  |   Yes   |  No   |
| Record a sale                         |  Yes  |  Yes  |   Yes   |  Yes  |
| Record a stock adjustment             |  Yes  |  Yes  |   Yes   |  No   |
| View inventory movement history       |  Yes  |  Yes  |   Yes   |  Yes  |
| Manage members and roles              |  Yes  |  No   |   No    |  No   |
| Update shop settings                  |  Yes  |  No   |   No    |  No   |
| View activity log                     |  Yes  |  No   |   No    |  No   |

**Planned, not implemented:** member management, shop settings, and a general activity log are not currently exposed by the API or UI. The role values in those rows describe intended product permissions, not available controls.

**Planned, not implemented:** the member-management, shop-settings, and general activity-log capabilities listed above are not currently exposed by the API or UI. The role values describe intended product permissions, not available controls.

The first-release Staff permissions are fixed and cannot be customized per shop: Staff can sell and view stock history, but cannot create or update products, manage categories, or adjust inventory. Only owners, admins, and managers can perform those restricted actions. Configurable Staff permission overrides are out of scope for the first release.

Authorization must be checked server-side. Hiding a button in the web app is not an authorization control.

## 6. Core user journeys

### Journey A — First-time owner setup

1. User registers with name, email, and password.
2. **Current implementation:** email verification is not available; registration and sign-in do not require an email-verification flow. Add a provider and verification routes only after that capability is approved and implemented.
3. User signs in and creates a shop with a name and currency.
4. The application creates the owner membership in the same transaction as the shop.
5. User lands on an empty-state dashboard with a clear next action to add a product.

### Journey B — Add a product and opening stock

1. Owner creates a category or selects an existing category.
2. Owner creates a product with name, SKU, selling price, optional cost, reorder threshold, and unit.
3. Owner records opening stock as an inventory movement with reason `opening_balance`.
4. Product becomes visible in the product list and inventory view.

### Journey C — Record a sale

1. Authorized member opens a new sale.
2. Member searches for products and adds quantities.
3. The UI shows line totals and order total using integer minor-unit arithmetic.
4. Member submits the sale once.
5. API validates shop membership, permissions, product ownership, and available quantities.
6. API creates the sale and sale-item snapshots, decreases product stock, and creates stock-movement records in one database transaction. A general activity/audit log is not currently implemented.
7. The UI shows a receipt/order detail page and refreshed stock.

### Journey D — Adjust stock

1. Authorized member selects a product and adjustment direction.
2. Member enters a positive quantity and a required reason.
3. API applies the change transactionally and rejects any operation that would produce negative stock.
4. The movement history displays before/after quantities, actor, timestamp, and reason.

## 7. Functional requirements and acceptance criteria

### Authentication and workspace

- **AUTH-01:** A visitor can register with a valid email and password.
  - Duplicate normalized emails are rejected with a safe, understandable response.
  - Passwords are stored only as secure password hashes; plaintext is never logged or persisted.
- **AUTH-02:** A user can sign in and sign out.
  - Session cookies are HttpOnly, Secure in production, and configured with an appropriate SameSite policy.
  - Session identifiers are rotated after authentication and invalidated on sign-out.
- **TEN-01:** A user can create a shop and becomes its owner.
  - Shop and owner membership creation are atomic.
- **TEN-02:** All tenant-scoped API operations verify the authenticated user's membership in the requested shop.
  - Requests for another shop's records return a non-disclosing not-found or forbidden response consistently.

### Products and categories

- **PROD-01:** An authorized owner can create, read, update, and archive products.
- **PROD-02:** SKU is unique within a shop when supplied.
- **PROD-03:** A product has a name, SKU, category (optional), selling price, optional cost, unit, reorder threshold, and active/archive state.
- **PROD-04:** Product lists support server-side pagination, search, and deterministic sorting.
- **PROD-05:** Archived products cannot be added to new sales but remain visible in historical orders.

### Inventory

- **INV-01:** Stock changes are represented by immutable inventory movement records.
- **INV-02:** A stock movement records shop, product, movement type, quantity delta, resulting quantity, reason, actor, timestamp, and optional source reference.
- **INV-03:** The product's current on-hand quantity is updated in the same transaction as its movement record.
- **INV-04:** Stock cannot become negative.
- **INV-05:** A member can view a product's movement history in chronological order.
- **INV-06:** Low-stock status is derived from `on_hand_quantity <= reorder_level` for active products.

### Sales and orders

- **ORD-01:** An authorized member can create a sale with one or more line items.
- **ORD-02:** Every line item references a product in the same shop as the order.
- **ORD-03:** Quantity must be a positive integer in the first release.
- **ORD-04:** The order total is calculated by the server from persisted product prices; the client cannot choose authoritative prices or totals.
- **ORD-05:** Sale creation, sale-item insertion, stock decrement, and inventory-movement insertion succeed or fail as one transaction. A separate activity-event table is not implemented.
- **ORD-06:** Concurrent sales cannot oversell the same product. Product rows are locked in a consistent order during the transaction, and stock availability is rechecked inside the transaction.
- **ORD-07:** A completed sale cannot be silently edited. Cancellation is owner-only; it restores stock with compensating inventory movements and preserves the original sale and item history.
- **ORD-08:** The API supports an idempotency key for sale creation so client retries do not create duplicate sales.

### Dashboard and activity

The dashboard and reports are implemented. A separate general-purpose activity log is a future capability, not part of the current API.

- **DASH-01:** Dashboard shows active-product and low-stock counts, today's sales total/count, a seven-day sales trend, and the five most recent non-cancelled sales.
- **DASH-02:** Dashboard data is scoped to the active shop.
- **Planned ACT-01:** Important actions should create activity records with actor, action, entity type/id, timestamp, and safe metadata. **Not implemented:** there is no general activity-log table or API route.
- **Planned ACT-02:** If an activity log is added, it must not contain passwords, session tokens, secrets, or unnecessary personal information.

## 8. Data and business rules

- Stock quantities are whole numbers in the MVP. Fractional units are out of scope until a clear use case is proven.
- Monetary values are represented as integer minor units plus an ISO 4217 currency code. Floating-point arithmetic is not used for prices or totals.
- Currency is configured per shop. A sale uses the shop's configured currency; historical orders retain their currency and unit prices as snapshots.
- SKU uniqueness is scoped to a shop, not globally.
- A product archive is a soft lifecycle transition; historical order items remain valid.
- Inventory movements are append-only from the application perspective. Corrections are new compensating movements, not edits to history.
- The product's current on-hand quantity is a maintained balance that must reconcile with its movement ledger. This invariant is checked in tests and can be checked by an admin/reporting query.

## 9. UX requirements

- Responsive layouts for desktop, tablet, and mobile widths.
- Every data-heavy page has loading, empty, error, and populated states.
- Forms provide inline validation and clear server-error messages.
- Destructive actions require confirmation and explain their impact.
- Tables support keyboard navigation, clear sort state, and accessible labels.
- Color is not the only way to communicate status.
- Target WCAG 2.2 AA for core flows, with keyboard and screen-reader checks during implementation.

## 10. Non-functional requirements

### Security

- Follow OWASP guidance for authentication, session management, input handling, access control, and secure headers.
- Use server-side authorization and tenant scoping on every protected query.
- Validate all untrusted input at API boundaries.
- Use parameterized database operations through the ORM/query builder.
- Keep secrets in environment variables or the deployment secret store.
- Apply rate limits to authentication and other abuse-sensitive endpoints.

### Reliability and data integrity

- Use database constraints to protect invariants where possible.
- Wrap multi-table business writes in database transactions.
- Make sale creation idempotent.
- Use explicit error handling and structured logs with request correlation IDs.

### Performance targets (initial engineering targets, to be measured)

- Common paginated list API reads: p95 under 500 ms at the seeded demo dataset size.
- Dashboard API: p95 under 800 ms at the seeded demo dataset size.
- Avoid unbounded list endpoints; require pagination for collections.
- Add indexes based on actual query patterns and validate plans for expensive queries.

### Maintainability

- TypeScript strict mode.
- Feature/module-oriented code organization.
- Document non-obvious architectural decisions as ADRs.
- Tests for business invariants and authorization boundaries.
- CI checks must pass before merging to `main`.

## 11. Analytics and success criteria

For the portfolio release, success means:

- **Target release criterion (not yet met):** a reviewer can sign in to a demo workspace and complete the primary product → stock → sale journey. The current public preview has no seeded reviewer workspace or shared demo credentials; see the README self-service walkthrough.
- The core business invariants have automated tests, including concurrency and tenant-isolation cases.
- The app can be started from documented instructions using a clean checkout.
- CI runs lint, type-check, tests, and build successfully.
- The repository explains architecture, setup, key trade-offs, and known limitations.
- At least one real target user has been asked to try the workflow, if access to a shop owner is available. Feedback must be represented honestly.

## 12. Open questions to resolve during implementation

1. Whether email verification and password reset should be added after the approved first-release scope.
2. Production hosting configuration and a verified database backup/restore strategy; preview hosting exists, but production launch remains gated.
3. Whether to provide a seeded demo workspace, demo login, or short-lived reviewer invitation.
