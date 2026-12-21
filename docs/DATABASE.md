# StockFlow — Database Design

- **Status:** Initial logical design; physical Drizzle schema to be implemented in Phase 1/2.
- **Database:** PostgreSQL
- **Last updated:** 2026-12-21

## 1. Design principles

1. Every tenant-owned record is scoped to a shop.
2. Use foreign keys and database constraints to enforce relationships and basic invariants.
3. Keep inventory movement history append-only from application workflows.
4. Store product balances for fast reads, but update them transactionally with ledger entries.
5. Preserve order-time prices and currency as immutable snapshots.
6. Use integer minor units for monetary amounts and integer units for MVP stock quantities.
7. Include `created_at` and, where appropriate, `updated_at` timestamps in UTC.

## 2. Entities

### `users`

| Column            | Type         | Rules            |
| ----------------- | ------------ | ---------------- |
| id                | uuid         | Primary key      |
| full_name         | varchar(120) | Not null         |
| email_normalized  | varchar(320) | Not null, unique |
| password_hash     | text         | Not null         |
| email_verified_at | timestamptz  | Nullable         |
| created_at        | timestamptz  | Not null         |
| updated_at        | timestamptz  | Not null         |

### `shops`

| Column        | Type         | Rules                            |
| ------------- | ------------ | -------------------------------- |
| id            | uuid         | Primary key                      |
| name          | varchar(160) | Not null                         |
| slug          | varchar(80)  | Not null; unique globally in MVP |
| currency_code | char(3)      | Not null; ISO 4217 code          |
| timezone      | varchar(64)  | Not null; IANA timezone          |
| created_at    | timestamptz  | Not null                         |
| updated_at    | timestamptz  | Not null                         |

### `shop_members`

| Column     | Type        | Rules                            |
| ---------- | ----------- | -------------------------------- |
| id         | uuid        | Primary key                      |
| shop_id    | uuid        | FK shops, not null               |
| user_id    | uuid        | FK users, not null               |
| role       | varchar(20) | `owner` or `staff`               |
| status     | varchar(20) | `active`, `invited`, `suspended` |
| created_at | timestamptz | Not null                         |
| updated_at | timestamptz | Not null                         |

Constraints: unique `(shop_id, user_id)`. Enforce at most one active owner per shop through a suitable partial unique index or a carefully designed ownership rule. Do not rely on the role string alone to establish tenant membership.

### `categories`

| Column     | Type         | Rules              |
| ---------- | ------------ | ------------------ |
| id         | uuid         | Primary key        |
| shop_id    | uuid         | FK shops, not null |
| name       | varchar(100) | Not null           |
| created_at | timestamptz  | Not null           |
| updated_at | timestamptz  | Not null           |

Constraints: unique `(shop_id, name)`; unique `(shop_id, id)` to support composite tenant-scoped references.

### `products`

| Column              | Type         | Rules                                  |
| ------------------- | ------------ | -------------------------------------- |
| id                  | uuid         | Primary key                            |
| shop_id             | uuid         | FK shops, not null                     |
| category_id         | uuid         | Nullable; same-shop FK                 |
| name                | varchar(180) | Not null                               |
| sku                 | varchar(80)  | Nullable; unique per shop when present |
| description         | text         | Nullable                               |
| selling_price_minor | bigint       | Not null, >= 0                         |
| cost_price_minor    | bigint       | Nullable, >= 0                         |
| unit                | varchar(24)  | Not null; MVP default `each`           |
| on_hand_quantity    | integer      | Not null, >= 0                         |
| reorder_level       | integer      | Not null, >= 0                         |
| status              | varchar(20)  | `active` or `archived`                 |
| created_at          | timestamptz  | Not null                               |
| updated_at          | timestamptz  | Not null                               |

Constraints: unique `(shop_id, id)`; partial unique `(shop_id, sku)` where SKU is not null; composite FK `(shop_id, category_id)` to `categories(shop_id, id)`.

### `orders`

| Column               | Type         | Rules                                  |
| -------------------- | ------------ | -------------------------------------- |
| id                   | uuid         | Primary key                            |
| shop_id              | uuid         | FK shops, not null                     |
| order_number         | varchar(32)  | Human-readable number, unique per shop |
| created_by_user_id   | uuid         | FK users, not null                     |
| status               | varchar(20)  | `completed` or `cancelled` in MVP      |
| currency_code        | char(3)      | Not null; currency snapshot            |
| subtotal_minor       | bigint       | Not null, >= 0                         |
| discount_minor       | bigint       | Not null, >= 0; default 0              |
| total_minor          | bigint       | Not null, >= 0                         |
| idempotency_key      | varchar(128) | Not null; unique per shop              |
| created_at           | timestamptz  | Not null                               |
| cancelled_at         | timestamptz  | Nullable                               |
| cancelled_by_user_id | uuid         | Nullable FK users                      |

Constraints: unique `(shop_id, id)` and `(shop_id, order_number)` and `(shop_id, idempotency_key)`.

### `order_items`

| Column                | Type         | Rules                                            |
| --------------------- | ------------ | ------------------------------------------------ |
| id                    | uuid         | Primary key                                      |
| shop_id               | uuid         | Not null; included for tenant-safe composite FKs |
| order_id              | uuid         | FK to order within same shop                     |
| product_id            | uuid         | FK to product within same shop                   |
| product_name_snapshot | varchar(180) | Not null                                         |
| sku_snapshot          | varchar(80)  | Nullable                                         |
| quantity              | integer      | Not null, > 0                                    |
| unit_price_minor      | bigint       | Not null, >= 0                                   |
| line_total_minor      | bigint       | Not null, >= 0                                   |
| created_at            | timestamptz  | Not null                                         |

### `inventory_movements`

| Column         | Type         | Rules                                                               |
| -------------- | ------------ | ------------------------------------------------------------------- |
| id             | uuid         | Primary key                                                         |
| shop_id        | uuid         | Not null                                                            |
| product_id     | uuid         | Same-shop FK to products                                            |
| movement_type  | varchar(32)  | `opening_balance`, `receipt`, `sale`, `adjustment`, `sale_reversal` |
| quantity_delta | integer      | Non-zero signed quantity                                            |
| quantity_after | integer      | Not null, >= 0                                                      |
| reason         | varchar(240) | Required for manual adjustments                                     |
| source_type    | varchar(32)  | Nullable; e.g. `order`                                              |
| source_id      | uuid         | Nullable; e.g. order ID                                             |
| actor_user_id  | uuid         | FK users, not null                                                  |
| created_at     | timestamptz  | Not null                                                            |

Constraints: unique `(shop_id, id)`; composite FK `(shop_id, product_id)` to products; index `(shop_id, product_id, created_at desc)`; index `(shop_id, created_at desc)`. Movement rows are not updated/deleted through normal application operations.

### `activity_logs`

| Column        | Type        | Rules                               |
| ------------- | ----------- | ----------------------------------- |
| id            | uuid        | Primary key                         |
| shop_id       | uuid        | FK shops, not null                  |
| actor_user_id | uuid        | Nullable FK users for system events |
| action        | varchar(80) | Not null                            |
| entity_type   | varchar(60) | Not null                            |
| entity_id     | uuid        | Nullable                            |
| metadata      | jsonb       | Safe, minimal structured metadata   |
| request_id    | varchar(64) | Nullable                            |
| created_at    | timestamptz | Not null                            |

Index `(shop_id, created_at desc)`. Never store credentials, session IDs, reset tokens, or payment secrets in metadata.

### `sessions`

| Column       | Type        | Rules              |
| ------------ | ----------- | ------------------ |
| id           | uuid        | Primary key        |
| user_id      | uuid        | FK users, not null |
| token_hash   | bytea       | Not null, unique   |
| expires_at   | timestamptz | Not null           |
| created_at   | timestamptz | Not null           |
| last_seen_at | timestamptz | Nullable           |

Expired sessions should be cleaned up by a scheduled maintenance task. Only a hash of the opaque cookie token is stored.

## 3. ER diagram

```mermaid
erDiagram
    USERS ||--o{ SHOP_MEMBERS : joins
    SHOPS ||--o{ SHOP_MEMBERS : has
    SHOPS ||--o{ CATEGORIES : owns
    SHOPS ||--o{ PRODUCTS : owns
    CATEGORIES ||--o{ PRODUCTS : groups
    SHOPS ||--o{ ORDERS : records
    USERS ||--o{ ORDERS : creates
    ORDERS ||--|{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : sold_as
    PRODUCTS ||--o{ INVENTORY_MOVEMENTS : tracks
    USERS ||--o{ INVENTORY_MOVEMENTS : performs
    SHOPS ||--o{ ACTIVITY_LOGS : records
    USERS ||--o{ SESSIONS : has
```

## 4. Critical constraints and indexes

- Unique normalized email on users.
- Unique membership pair `(shop_id, user_id)`.
- Unique SKU per shop when SKU is present.
- Non-negative `on_hand_quantity`, prices, and totals.
- Positive `order_items.quantity`.
- Same-shop composite foreign keys for category/product/order relationships.
- Product list index such as `(shop_id, status, name, id)`; add search-specific indexes after choosing the search strategy.
- Movement history index `(shop_id, product_id, created_at DESC)`.
- Order list index `(shop_id, created_at DESC, id DESC)`.
- Activity index `(shop_id, created_at DESC)`.
- Unique idempotency key per shop for sale creation.

## 5. Transaction boundaries

### Create shop

Insert shop and owner membership in one transaction.

### Add opening stock

Insert product with initial balance zero, then apply an opening-balance movement and balance update in one transaction. This ensures the ledger explains the balance.

### Create sale

In one transaction: claim idempotency key; lock product rows in deterministic order; validate stock; insert order and line items; decrement balances; insert sale movements; insert activity; store replayable idempotency response. Any failure rolls back all writes.

### Cancel sale

In one transaction: lock order and affected products; validate order state; mark order cancelled; restore each line quantity; insert reversal movements; insert activity. Enforce one cancellation only.

## 6. Reconciliation

Add a development/admin-only query or test that compares each product's `on_hand_quantity` to the sum of its movement deltas. The opening balance must be represented by a movement. Any mismatch is a data-integrity defect to investigate, not something to silently patch.

## 7. Decisions to revisit

- Whether shop slug must be globally unique or unique per owner.
- Whether to enforce single-owner semantics with a partial unique index or a dedicated `owner_user_id` column plus membership invariant.
- Whether fractional stock units are a genuine product requirement.
- Whether PostgreSQL row-level security is worth adding as defense in depth.
- Whether an idempotency result table is needed beyond a unique key on `orders`.
