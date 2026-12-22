# StockFlow — Database Design

- **Status:** Accepted logical and Phase 1 physical design
- **Database:** PostgreSQL
- **ORM and migrations:** Drizzle ORM / Drizzle Kit
- **Last updated:** 2026-12-22

## 1. Tenant terminology and scope

An **organization** is the tenant and security boundary in the database. A small business may be presented as a shop in the product UI, but persisted tenant ownership uses `organization_id` consistently. An organization may later contain multiple physical locations without changing the tenant identity.

The initial schema creates `organizations`, `users`, `memberships`, `categories`, `products`, `stock_movements`, and `sessions`. Orders, order items, and activity logs remain later feature migrations.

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

| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | Primary key |
| name | varchar(160) | Not null |
| slug | varchar(80) | Not null, globally unique in MVP |
| currency_code | varchar(3) | Not null, uppercase; default USD |
| timezone | varchar(64) | Not null IANA timezone; default UTC |
| status | enum | active or suspended |
| created_at / updated_at | timestamptz | Not null |

### `users`

| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | Primary key |
| email_normalized | varchar(320) | Not null, unique |
| password_hash | varchar(255) | Not null; Argon2id PHC string |
| first_name / last_name | varchar(80) | Not null |
| email_verified_at | timestamptz | Nullable |
| is_active | boolean | Not null, default true |
| created_at / updated_at | timestamptz | Not null |

The API trims and lowercases email addresses before persistence. Plaintext passwords are never stored.

### `memberships`

| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | Primary key |
| organization_id | uuid | FK organizations, not null |
| user_id | uuid | FK users, not null |
| role | enum | owner, admin, manager, staff |
| status | enum | active, invited, suspended |
| created_at / updated_at | timestamptz | Not null |

Unique `(organization_id, user_id)`; index `(user_id)`. An invited membership cannot have the owner role.

### `categories`, `products`, and `stock_movements`

These retain the tenant-safe keys, constraints, and ledger rules established in the initial database foundation. See the schema files under `apps/api/src/db/schema` for the authoritative column definitions.

### `sessions`

| Column | Type | Rules |
| --- | --- | --- |
| id | uuid | Primary key |
| user_id | uuid | FK users, cascade on delete |
| token_hash | varchar(64) | Unique HMAC-SHA-256 verifier; never raw token |
| expires_at | timestamptz | Not null |
| created_at | timestamptz | Not null, default now |
| last_seen_at | timestamptz | Nullable |
| revoked_at | timestamptz | Nullable; set on sign-out or rotation |

Indexes support user session lookup and expiry maintenance. The cookie contains a cryptographically random 256-bit token; only its keyed HMAC verifier is persisted.

## 4. Later logical entities

### `orders`

An order belongs to one organization and has a tenant-unique order number and idempotency key, creator, status, currency snapshot, subtotal/discount/total in bigint minor units, and timestamps/cancellation metadata.

### `order_items`

Each line stores organization, order and product composite references, product-name/SKU snapshots, positive integer quantity, unit-price and line-total minor-unit snapshots, and creation time.

### `activity_logs`

Organization, nullable actor, action, entity type/id, minimal safe JSON metadata, request ID, and timestamp. Never store credentials, session IDs, reset tokens, or payment secrets in metadata.

## 5. Transaction boundaries

Organization creation and initial owner membership must be one transaction. Registration and initial session creation are also one transaction. Session rotation revokes the presented prior session and creates its replacement in one transaction. Sign-out revokes the current session before clearing the browser cookie.

Inventory receipts, adjustments, sales, and cancellations retain the atomic transaction boundaries described in the architecture and product requirements.

## 6. Reconciliation and integrity

Product balances must reconcile with the movement ledger. Integration tests against PostgreSQL must cover tenant-scoped foreign keys, unique constraints, non-negative prices/quantities, partial SKU uniqueness, and transactional business writes.

## 7. Decisions deferred

- Multi-location inventory and per-location balances.
- Fractional stock units.
- PostgreSQL row-level security as defense in depth.
- Shared rate-limit storage for multi-instance deployment.
- Scheduled deletion of expired/revoked sessions.
