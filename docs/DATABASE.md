# StockFlow — Database Design

- **Status:** Accepted logical and Phase 1 physical design
- **Database:** PostgreSQL
- **ORM and migrations:** Drizzle ORM / Drizzle Kit
- **Last updated:** 2026-12-21

## 1. Tenant terminology and scope

An **organization** is the tenant and security boundary in the database. A small business may be presented as a shop in the product UI, but persisted tenant ownership uses `organization_id` consistently. An organization may later contain multiple physical locations without changing the tenant identity.

This first database foundation creates `organizations`, `users`, `memberships`, `categories`, `products`, and `stock_movements`. Orders, order items, activity logs, and sessions are later feature migrations; their intended logical model is described below so the foundation remains compatible with the product requirements.

## 2. Design principles

1. Every tenant-owned record carries `organization_id` and tenant-scoped relationships use composite foreign keys.
2. PostgreSQL constraints enforce relationships and row-level invariants; API authorization remains mandatory.
3. Product balances are maintained for fast reads and updated transactionally with immutable-from-the-application movement records.
4. The movement ledger is append-only in application workflows. Corrections are compensating movements, not edits to history.
5. Money is stored as integer minor units, never floating point. Product prices use PostgreSQL `bigint`; the Drizzle `number` mode is safe only while values stay within JavaScript's safe-integer range.
6. Currency is configured on the organization and copied onto completed orders as a historical snapshot.
7. Stock quantities are whole numbers in the MVP.
8. Timestamps are timezone-aware and stored in UTC.
9. Schema changes are generated as SQL migrations, reviewed, committed, and applied through the migration runner. Do not use `db:push` for shared or production databases.

## 3. Phase 1 physical schema

### `organizations`

| Column                  | Type         | Rules                                                 |
| ----------------------- | ------------ | ----------------------------------------------------- |
| id                      | uuid         | Primary key                                           |
| name                    | varchar(160) | Not null                                              |
| slug                    | varchar(80)  | Not null, globally unique in MVP                      |
| currency_code           | varchar(3)   | Not null, uppercase three-character code; default USD |
| timezone                | varchar(64)  | Not null IANA timezone identifier; default UTC        |
| status                  | enum         | active or suspended                                   |
| created_at / updated_at | timestamptz  | Not null                                              |

The application validates currency codes against ISO 4217 and timezones against the IANA database. The database enforces basic format/non-empty invariants.

### `users`

| Column                  | Type         | Rules                  |
| ----------------------- | ------------ | ---------------------- |
| id                      | uuid         | Primary key            |
| email_normalized        | varchar(320) | Not null, unique       |
| password_hash           | varchar(255) | Not null               |
| first_name / last_name  | varchar(80)  | Not null               |
| email_verified_at       | timestamptz  | Nullable               |
| is_active               | boolean      | Not null, default true |
| created_at / updated_at | timestamptz  | Not null               |

The API normalizes email before persistence (trim and lowercase). Passwords are stored only as secure password hashes.

### `memberships`

| Column                  | Type        | Rules                        |
| ----------------------- | ----------- | ---------------------------- |
| id                      | uuid        | Primary key                  |
| organization_id         | uuid        | FK organizations, not null   |
| user_id                 | uuid        | FK users, not null           |
| role                    | enum        | owner, admin, manager, staff |
| status                  | enum        | active, invited, suspended   |
| created_at / updated_at | timestamptz | Not null                     |

Unique `(organization_id, user_id)`; index `(user_id)`. An invited membership cannot have the owner role. Organization creation and initial owner membership must be one transaction. The service layer must maintain at least one active owner; this cross-row invariant is not expressible as a simple CHECK constraint.

### `categories`

| Column                  | Type         | Rules                      |
| ----------------------- | ------------ | -------------------------- |
| id                      | uuid         | Primary key                |
| organization_id         | uuid         | FK organizations, not null |
| name                    | varchar(120) | Not null                   |
| description             | varchar(500) | Nullable                   |
| created_at / updated_at | timestamptz  | Not null                   |

Unique `(organization_id, name)` and `(organization_id, id)`. The composite unique key supports tenant-safe product references.

### `products`

| Column                  | Type          | Rules                                          |
| ----------------------- | ------------- | ---------------------------------------------- |
| id                      | uuid          | Primary key                                    |
| organization_id         | uuid          | FK organizations, not null                     |
| category_id             | uuid          | Nullable; same-organization FK                 |
| name                    | varchar(180)  | Not null                                       |
| sku                     | varchar(80)   | Nullable; unique per organization when present |
| description             | varchar(1000) | Nullable                                       |
| selling_price_minor     | bigint        | Not null, >= 0                                 |
| cost_price_minor        | bigint        | Nullable, >= 0                                 |
| unit                    | varchar(24)   | Not null, default each                         |
| on_hand_quantity        | integer       | Not null, default 0, >= 0                      |
| reorder_level           | integer       | Not null, default 0, >= 0                      |
| is_active               | boolean       | Not null, default true                         |
| created_at / updated_at | timestamptz   | Not null                                       |

Unique `(organization_id, id)`; partial unique `(organization_id, sku)` where SKU is not null; composite FK `(organization_id, category_id)` to categories. Index `(organization_id, is_active, name, id)`. Currency is inherited from the organization; it is not duplicated on each product.

### `stock_movements`

| Column          | Type         | Rules                                                     |
| --------------- | ------------ | --------------------------------------------------------- |
| id              | uuid         | Primary key                                               |
| organization_id | uuid         | Not null                                                  |
| product_id      | uuid         | Same-organization FK, not null                            |
| actor_user_id   | uuid         | FK users, not null                                        |
| type            | enum         | opening_balance, receipt, sale, adjustment, sale_reversal |
| quantity_delta  | integer      | Signed, non-zero                                          |
| quantity_after  | integer      | Not null, >= 0                                            |
| reason          | varchar(240) | Nullable except manual adjustments                        |
| source_type     | varchar(32)  | Nullable                                                  |
| source_id       | uuid         | Nullable                                                  |
| created_at      | timestamptz  | Not null                                                  |

Indexes support organization/product history, organization-wide history, and source lookup. Composite FK `(organization_id, product_id)` prevents cross-tenant product references. A movement's actor must have a membership in the same organization, enforced by a composite foreign key to memberships. Normal application operations never update or delete movement rows.

## 4. Later logical entities

These tables are intentionally not part of the initial migration.

### `orders`

An order belongs to one organization and has a tenant-unique order number and idempotency key, creator, status, currency snapshot, subtotal/discount/total in bigint minor units, and timestamps/cancellation metadata. Use unique `(organization_id, id)`, `(organization_id, order_number)`, and `(organization_id, idempotency_key)`.

### `order_items`

Each line stores organization, order and product composite references, product-name/SKU snapshots, positive integer quantity, unit-price and line-total minor-unit snapshots, and creation time. Historical order lines must not change when a product is renamed or repriced.

### `activity_logs`

Organization, nullable actor, action, entity type/id, minimal safe JSON metadata, request ID, and timestamp. Never store credentials, session IDs, reset tokens, or payment secrets in metadata.

### `sessions`

User, unique token hash, expiry, creation time, and nullable last-seen time. Store only a hash of the opaque cookie token. Expired sessions are removed by a scheduled maintenance task.

## 5. Transaction boundaries

### Create organization

Insert organization and initial owner membership in one transaction.

### Add opening stock

Create the product with a zero balance, then apply an opening-balance movement and update the product balance in the same transaction. This makes the ledger explain the balance from inception.

### Receive or adjust stock

Lock the product row, calculate the resulting balance, reject a negative result, update the balance, and insert a movement containing both delta and resulting quantity in one transaction. Manual adjustments require a reason.

### Create sale

In one transaction: claim the idempotency key; lock affected product rows in deterministic ID order; validate active products and available stock; insert order and line snapshots; decrement balances; insert sale movements; insert activity; persist a replayable idempotency response. Any failure rolls back all writes.

### Cancel sale

In one transaction: lock order and affected products; validate order state; mark order cancelled; restore quantities; insert compensating sale-reversal movements; insert activity. Enforce cancellation only once.

## 6. Reconciliation and integrity

For every product, `on_hand_quantity` must equal the sum of its movement `quantity_delta` values. Each movement's `quantity_after` must represent the resulting balance at the time it was applied. Opening stock must be represented by an opening-balance movement. Mismatches are integrity defects to investigate, not values to silently overwrite.

Integration tests against PostgreSQL must cover tenant-scoped foreign keys, unique constraints, non-negative prices/quantities, partial SKU uniqueness, and transactional balance/ledger updates. Cross-row and concurrency invariants belong in service-level transaction tests.

## 7. Decisions deferred

- Multi-location inventory and per-location balances.
- Fractional stock units.
- PostgreSQL row-level security as defense in depth.
- Single-owner enforcement strategy beyond service-level invariant checks.
- Search-specific indexes after query patterns are measured.
- Idempotency response storage beyond the order's unique idempotency key.
