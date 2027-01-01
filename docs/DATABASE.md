# StockFlow — Database Design

- **Status:** Accepted logical and Phase 1 physical design
- **Database:** PostgreSQL
- **ORM and migrations:** Drizzle ORM / Drizzle Kit
- **Last updated:** 2027-01-01

## 1. Tenant terminology and scope

An **organization** is the tenant and security boundary in the database. A small business may be presented as a shop in the product UI, but persisted tenant ownership uses `organization_id` consistently. An organization may later contain multiple physical locations without changing the tenant identity.

The implemented schema includes organizations, users, memberships, invitations, categories, products, stock movements, application sessions, sales, sale items, and supporting settings/lifecycle tables. User records are linked to Firebase by a unique nullable `firebase_uid`; Firebase credentials are not stored in PostgreSQL. The diagram below is a logical summary; the Drizzle schema and committed SQL migrations are authoritative for exact columns, constraints, and indexes.

## 2. Current entity-relationship diagram

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ MEMBERSHIPS : has
    USERS ||--o{ MEMBERSHIPS : joins
    ORGANIZATIONS ||--o{ CATEGORIES : defines
    ORGANIZATIONS ||--o{ PRODUCTS : owns
    CATEGORIES o|--o{ PRODUCTS : categorizes
    ORGANIZATIONS ||--o{ STOCK_MOVEMENTS : records
    PRODUCTS ||--o{ STOCK_MOVEMENTS : changes
    MEMBERSHIPS ||--o{ STOCK_MOVEMENTS : acts
    USERS ||--o{ SESSIONS : holds
    USERS ||--o{ PASSWORD_RESET_TOKENS : requests
    ORGANIZATIONS ||--o{ SALES : records
    MEMBERSHIPS ||--o{ SALES : creates
    SALES ||--|{ SALE_ITEMS : contains
    PRODUCTS ||--o{ SALE_ITEMS : referenced_by

    ORGANIZATIONS {
        uuid id PK
        varchar name
        varchar slug UK
        varchar currency_code
        varchar timezone
        enum status
    }
    USERS {
        uuid id PK
        varchar email_normalized UK
        varchar password_hash
        boolean is_active
    }
    MEMBERSHIPS {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        enum role
        enum status
    }
    CATEGORIES {
        uuid id PK
        uuid organization_id FK
        varchar name
    }
    PRODUCTS {
        uuid id PK
        uuid organization_id FK
        uuid category_id FK
        varchar sku
        bigint selling_price_minor
        integer on_hand_quantity
        integer reorder_level
        boolean is_active
    }
    STOCK_MOVEMENTS {
        uuid id PK
        uuid organization_id FK
        uuid product_id FK
        uuid actor_user_id FK
        enum type
        integer quantity_delta
        integer quantity_after
    }
    SESSIONS {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
    }
    PASSWORD_RESET_TOKENS {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz used_at
    }
    SALES {
        uuid id PK
        uuid organization_id FK
        uuid created_by_user_id FK
        varchar currency_code
        bigint total_minor
        timestamptz created_at
    }
    SALE_ITEMS {
        uuid id PK
        uuid organization_id FK
        uuid sale_id FK
        uuid product_id FK
        varchar product_name
        varchar sku
        integer quantity
        bigint unit_price_minor
        bigint line_total_minor
    }
```

Tenant-owned relationships use organization-scoped composite foreign keys where required. The actor relationships from stock movements and sales point to a membership in the same organization, not merely to an arbitrary user. Sale items retain product and price snapshots so later catalogue edits do not rewrite recorded sales.

## 3. Design principles

1. Every tenant-owned record carries `organization_id` and tenant-scoped relationships use composite foreign keys.
2. PostgreSQL constraints enforce relationships and row-level invariants; API authorization remains mandatory.
3. Product balances are maintained for fast reads and updated transactionally with immutable-from-the-application movement records.
4. The movement ledger is append-only in application workflows. Corrections are compensating movements, not edits to history.
5. Money is stored as integer minor units, never floating point. Product prices use PostgreSQL `bigint`; the Drizzle `number` mode is safe only while values stay within JavaScript's safe-integer range.
6. Currency is configured on the organization and copied onto each sale as a historical snapshot.
7. Stock quantities are whole numbers in the MVP.
8. Timestamps are timezone-aware and stored in UTC.
9. Schema changes are generated as SQL migrations, reviewed, committed, and applied through the migration runner. Do not use `db:push` for shared or production databases.

## 4. Implemented physical schema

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

| Column                  | Type        | Rules                      |
| ----------------------- | ----------- | -------------------------- |
| id                      | uuid        | Primary key                |
| organization_id         | uuid        | FK organizations, not null |
| user_id                 | uuid        | FK users, not null         |
| role                    | enum        | owner, staff               |
| status                  | enum        | active, invited, suspended |
| created_at / updated_at | timestamptz | Not null                   |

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

| Column          | Type         | Rules                                                                |
| --------------- | ------------ | -------------------------------------------------------------------- |
| id              | uuid         | Primary key                                                          |
| organization_id | uuid         | Not null                                                             |
| product_id      | uuid         | Same-organization FK, not null                                       |
| actor_user_id   | uuid         | FK users, not null                                                   |
| type            | enum         | opening_balance, receipt, stock_out, sale, adjustment, sale_reversal |
| quantity_delta  | integer      | Signed, non-zero                                                     |
| quantity_after  | integer      | Not null, >= 0                                                       |
| reason          | varchar(240) | Nullable except manual movements                                     |
| source_type     | varchar(32)  | Nullable                                                             |
| source_id       | uuid         | Nullable                                                             |
| created_at      | timestamptz  | Not null                                                             |

Indexes support organization/product history, organization-wide history, and source lookup. Composite FK `(organization_id, product_id)` prevents cross-tenant product references. A movement's actor must have a membership in the same organization, enforced by a composite foreign key to memberships. Normal application operations never update or delete movement rows.

## 5. Sales and session tables

### `sales`

A sale belongs to one organization and records its creator membership, currency snapshot, total in integer minor units, and creation time. The creator foreign key is scoped to `(organization_id, user_id)` in `memberships`.

### `sale_items`

Each line belongs to a sale and references a product in the same organization. It stores product name, SKU, and unit snapshots alongside a positive integer quantity and unit-price/line-total snapshots. These snapshots preserve the receipt history when catalogue details later change.

### `sessions`

A session belongs to a user and stores a unique HMAC-SHA-256 token verifier, expiry, creation time, nullable last-seen time, and nullable revocation time. The browser receives an opaque token; only its keyed verifier is stored in PostgreSQL. Sign-out and session rotation set `revoked_at`.

### `password_reset_tokens`

A password reset token belongs to a user and stores only a unique SHA-256 token hash, a 30-minute expiry, creation time, and nullable `used_at`. Tokens are single-use; requesting a new link invalidates previous outstanding links. Deleting a user cascades to their reset tokens. Successful password changes consume the token and revoke all active sessions in one transaction.

## 6. Transaction boundaries

### Create organization

Insert organization and initial owner membership in one transaction.

### Add opening stock

Create the product with a zero balance, then apply an opening-balance movement and update the product balance in the same transaction. This makes the ledger explain the balance from inception.

### Receive, issue, or adjust stock

Update the product balance and insert a movement containing both delta and resulting quantity in one transaction. Stock receipts must be positive; stock-outs accept a positive quantity and record its negative delta; adjustments accept a signed non-zero delta. All operations reject negative resulting balances and require a reason.

### Create sale

In one transaction: lock affected product rows in deterministic ID order; validate active products and available stock; insert the sale and line snapshots; decrement balances; insert sale movements. Any failure rolls back all writes. The current schema stores a shop-scoped idempotency key and request hash. When a client supplies `Idempotency-Key`, the API returns the original sale for an equivalent retry and rejects reuse of the same key with a different cart. Requests without a key remain non-idempotent; clients should send a unique key for each intended checkout and reuse it only for retries of that checkout.

### Cancel sale

Cancellation is an owner-only operation. In one transaction, the API locks the organization-scoped sale, rejects an already-cancelled sale, loads its original item snapshots, locks the affected products in deterministic ID order, restores each product balance, and appends a `sale_reversal` stock movement linked to the original sale (`source_type = 'sale'`, `source_id = sale.id`). The original sale and its items remain intact for history; cancellation is represented by the compensating ledger entries rather than deleting or rewriting the sale. Dashboard and report revenue queries exclude sales with a matching reversal movement. Repeated cancellation attempts are rejected.

## 7. Reconciliation and integrity

For every product, `on_hand_quantity` must equal the sum of its movement `quantity_delta` values. Each movement's `quantity_after` must represent the resulting balance at the time it was applied. Opening stock must be represented by an opening-balance movement. Mismatches are integrity defects to investigate, not values to silently overwrite.

Integration tests against PostgreSQL must cover tenant-scoped foreign keys, unique constraints, non-negative prices/quantities, partial SKU uniqueness, and transactional balance/ledger updates. Cross-row and concurrency invariants belong in service-level transaction tests.

## 8. Decisions deferred

- Multi-location inventory and per-location balances.
- Fractional stock units.
- PostgreSQL row-level security as defense in depth.
- Single-owner enforcement strategy beyond service-level invariant checks.
- Search-specific indexes after query patterns are measured.
- Optional idempotency keys for sale creation are implemented; clients must supply the key to receive retry protection.
- Activity/audit log table and associated retention policy.
