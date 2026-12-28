# StockFlow HTTP API reference

- **Base URL (local):** `http://localhost:4000`
- **API prefix:** `/api/v1`
- **Format:** JSON request/response bodies unless noted otherwise
- **Authentication:** server-side session cookie
- **Status:** describes the routes currently implemented in `apps/api/src`; it is not a generated OpenAPI specification.

## Request conventions

### Session authentication

Verify your email after registering, then log in. Only a successful login sets an HttpOnly session cookie:

- Local development: `stockflow_session`
- Production: `__Host-stockflow_session` (Secure, host-only cookie)

Send the cookie on subsequent authenticated requests. The browser client uses credentialed requests. The API does not accept a client-supplied user ID as authentication.

Credential submission is rate-limited. Registration and login bodies are validated before persistence is accessed.

### Shop selection and tenant authorization

Every endpoint under categories, products, sales, dashboard, and reports requires:

```http
X-Organization-Id: <organization UUID>
```

This header selects the shop; it does **not** grant access. The API checks that the signed-in user has an active membership in an active organization on every request. Missing or malformed headers return `400`; missing authentication returns `401`; inactive or unauthorized membership returns `403`.

Organization listing and creation are user-scoped and do not require this header.

### Mutating requests

POST, PATCH, and DELETE requests under `/api/v1` must include an `Origin` matching the configured `CLIENT_URL`. An untrusted or missing Origin is rejected with `403`. Send JSON with `Content-Type: application/json`.

### Money and quantities

- Prices and totals are integer minor units (for example, 12500 means 125.00 in a two-decimal currency; currency-specific display rules belong to the client).
- Stock and sale quantities are whole numbers.
- The API calculates sale prices from the current server-side product records. Do not send prices in checkout payloads.

## Endpoints

### Health

| Method | Path                | Authentication | Description                                                      |
| ------ | ------------------- | -------------- | ---------------------------------------------------------------- |
| GET    | `/api/health`       | Public         | Process liveness                                                 |
| GET    | `/api/health/ready` | Public         | Database readiness; returns `503` if the database is unavailable |

### Authentication

| Method | Path                                  | Authentication       | Success                                                                             |
| ------ | ------------------------------------- | -------------------- | ----------------------------------------------------------------------------------- |
| POST   | `/api/v1/auth/register`               | Public, rate-limited | `201`; creates an unverified account and sends a verification link                  |
| POST   | `/api/v1/auth/login`                  | Public, rate-limited | `200`; starts/rotates a session only after email verification                       |
| POST   | `/api/v1/auth/verify-email`           | Public, rate-limited | `200`; consumes a single-use 24-hour verification token                             |
| POST   | `/api/v1/auth/verify-email/resend`    | Public, rate-limited | `200`; requests a new verification email with an account-neutral response           |
| GET    | `/api/v1/auth/me`                     | Session              | `200`; returns the current user                                                     |
| POST   | `/api/v1/auth/logout`                 | Session optional     | `200`; revokes the current session when present and clears the cookie               |
| POST   | `/api/v1/auth/password-reset/request` | Public, rate-limited | `200`; sends a reset link when the account exists, with an account-neutral response |
| POST   | `/api/v1/auth/password-reset/confirm` | Public, rate-limited | `200`; consumes a single-use token, changes the password, and revokes all sessions  |

Register body:

```json
{
  "email": "owner@example.com",
  "password": "at-least-12-characters",
  "firstName": "Shop",
  "lastName": "Owner"
}
```

Login body:

```json
{
  "email": "owner@example.com",
  "password": "your-password"
}
```

### Organizations (shops)

| Method | Path                                    | Authentication   | Description                                                                       |
| ------ | --------------------------------------- | ---------------- | --------------------------------------------------------------------------------- |
| GET    | `/api/v1/organizations`                 | Session          | Lists organizations where the user has membership                                 |
| POST   | `/api/v1/organizations`                 | Verified session | Creates an organization and its initial owner membership                          |
| DELETE | `/api/v1/organizations/:organizationId` | Active owner     | Permanently deletes that shop, its products, stock ledger, sales, and memberships |

Create body:

```json
{
  "name": "My Shop",
  "slug": "my-shop",
  "currencyCode": "NPR",
  "timezone": "Asia/Kathmandu"
}
```

`currencyCode` defaults to `USD`; `timezone` defaults to `UTC`. The slug is normalized to lowercase and must contain lowercase letters/numbers separated by single hyphens.

Shop deletion requires the exact current shop name and an explicit confirmation:

```json
{
  "shopName": "My Shop",
  "confirmation": "DELETE"
}
```

### Profile and account deletion

| Method | Path              | Authentication             | Description                                                                                                                                                                                                                                                     |
| ------ | ----------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PATCH  | `/api/v1/profile` | Session                    | Updates the current user's name                                                                                                                                                                                                                                 |
| DELETE | `/api/v1/profile` | Session + current password | Permanently deletes accounts without retained business activity; otherwise disables and anonymizes the account to preserve sales and stock history. Revokes sessions and removes outstanding auth tokens. Owners must delete or transfer all owned shops first. |

Account deletion request body:

```json
{
  "password": "your-current-password",
  "confirmation": "DELETE"
}
```

### Categories

All category endpoints require a session and `X-Organization-Id`. Both roles can read; only owners can create, update, or delete. The only membership roles are `owner` and `staff`.

| Method | Path                             | Role           | Description                                           |
| ------ | -------------------------------- | -------------- | ----------------------------------------------------- |
| GET    | `/api/v1/categories`             | Owner or staff | Lists categories belonging to the selected shop       |
| POST   | `/api/v1/categories`             | Owner          | Creates a category                                    |
| PATCH  | `/api/v1/categories/:categoryId` | Owner          | Updates a category name or description                |
| DELETE | `/api/v1/categories/:categoryId` | Owner          | Deletes a category only when no products reference it |

Create category body:

```json
{
  "name": "Beverages",
  "description": "Tea, coffee, and other drinks"
}
```

The name is required, trimmed, internal whitespace is collapsed, and its maximum length is 120 characters. Description is optional, nullable, and limited to 500 characters. Names are unique within a shop without regard to letter case; duplicates return `409`. Category IDs must be UUIDs. A category referenced by any product cannot be deleted: the API returns `409` until products are unassigned or reassigned. Category deletion uses the existing restrictive foreign key and does not alter product records.

### Products and inventory

All endpoints in this section require a session and `X-Organization-Id`.

| Method                            | Path                                      | Role           | Description                                                            |
| --------------------------------- | ----------------------------------------- | -------------- | ---------------------------------------------------------------------- |
| GET                               | `/api/v1/products`                        | Owner or staff | Lists active products with server-side search, sorting, and pagination |
| POST                              | `/api/v1/products`                        | Owner          | Creates a product, optionally with opening stock                       |
| PATCH                             | `/api/v1/products/:productId`             | Owner          | Updates supplied product fields                                        |
| POST                              | `/api/v1/products/:productId/archive`     | Owner          | Archives a product only when its stock is zero                         |
| GET                               | `/api/v1/products/:productId/movements`   | Owner or staff | Lists a product's stock movement history                               |
| GET                               | `/api/v1/products/movements`              | Owner or staff | Lists searchable, filtered, paginated shop-wide stock history          |
| POST                              | `/api/v1/products/:productId/receipts`    | Owner          | Receives stock with a positive quantity and reason                     |
| POST                              | `/api/v1/products/:productId/stock-outs`  | Owner          | Issues stock with a positive quantity and reason                       |
| POST                              | `/api/v1/products/:productId/adjustments` | Owner          | Records a signed stock adjustment with a reason                        |
| Product listing query parameters: |

| Parameter       | Default | Allowed values / limits                      | Description                                   |
| --------------- | ------- | -------------------------------------------- | --------------------------------------------- |
| `page`          | `1`     | Integer from 1 to 1,000,000                  | Page number                                   |
| `pageSize`      | `20`    | Integer from 1 to 100                        | Products per page                             |
| `search`        | Empty   | Up to 100 characters                         | Case-insensitive name or SKU search           |
| `stockStatus`   | `all`   | `all`, `low`, `in-stock`                     | Filter by stock relative to the reorder level |
| `sortBy`        | `name`  | `name`, `sku`, `price`, `stock`, `createdAt` | Sort field                                    |
| `sortDirection` | `asc`   | `asc`, `desc`                                | Sort direction                                |

The response contains `products` and `pagination` (`page`, `pageSize`, `total`, and `totalPages`). Search and stock filters are applied before the total count and page slice are calculated.

Create product body:

```json
{
  "name": "Green Tea",
  "sku": "GT-01",
  "description": "Loose-leaf green tea",
  "categoryId": "11111111-1111-4111-8111-111111111111",
  "sellingPriceMinor": 12500,
  "costPriceMinor": 7500,
  "unit": "each",
  "openingQuantity": 10,
  "reorderLevel": 2
}
```

Required fields are `name` and `sellingPriceMinor`. `sku`, `description`, and `costPriceMinor` may be omitted; `unit`, `openingQuantity`, and `reorderLevel` default to `each`, `0`, and `0`.

Update product accepts one or more of: `name`, `sku`, `description`, `categoryId`, `sellingPriceMinor`, `costPriceMinor`, `unit`, and `reorderLevel`. Set `categoryId` to `null` to remove the product's category. At least one field is required. Product IDs are UUIDs.

Stock receipt body:

```json
{
  "quantity": 5,
  "reason": "Supplier delivery"
}
```

Receipts require a positive whole-number quantity and a non-empty reason. The product balance and `receipt` movement are written in one database transaction. A receipt that would exceed the supported stock quantity is rejected with `409`.

Stock-out body:

```json
{
  "quantity": 2,
  "reason": "Damaged goods"
}
```

Stock-outs require a positive whole-number quantity and a non-empty reason. The API records a negative `stock_out` movement and rejects insufficient stock with `409`; the balance update and movement insert are atomic.

Shop-wide movement history accepts `page` (default `1`), `pageSize` (default `25`, maximum `100`), `search` (product name or SKU, up to 100 characters), and optional `type` (`opening_balance`, `receipt`, `stock_out`, `sale`, `adjustment`, or `sale_reversal`). It returns movement rows with product, actor, reason, signed quantity change, resulting balance, and pagination metadata.

Stock adjustment body:

```json
{
  "quantityDelta": -2,
  "reason": "Damaged items"
}
```

The adjustment delta must be a non-zero integer. A negative adjustment that would make stock negative is rejected with `409`. Sale checkout and cancellation also record stock-out and reversal movements transactionally.

### Sales

All endpoints require a session and `X-Organization-Id`. Both owner and staff can record sales.

| Method | Path                           | Role           | Description                                                                        |
| ------ | ------------------------------ | -------------- | ---------------------------------------------------------------------------------- |
| GET    | `/api/v1/sales`                | Owner or staff | Lists up to the latest 100 sales for the shop                                      |
| GET    | `/api/v1/sales/:saleId`        | Owner or staff | Reads one sale, its item snapshots, and its completed/cancelled status             |
| POST   | `/api/v1/sales`                | Owner or staff | Creates a sale and deducts stock transactionally; supports `Idempotency-Key`       |
| POST   | `/api/v1/sales/:saleId/cancel` | Owner only     | Cancels a completed sale and restores stock using compensating inventory movements |

Create sale body:

```json
{
  "items": [
    {
      "productId": "11111111-1111-4111-8111-111111111111",
      "quantity": 2
    }
  ]
}
```

The cart must contain 1–100 unique product IDs, each with a positive integer quantity. Client-supplied prices or additional item properties are rejected. The API locks products, checks available stock, snapshots product/price details, deducts balances, and records stock movements in one database transaction. Insufficient stock or unavailable products return a conflict/not-found response.

Clients may send an `Idempotency-Key` header (1–255 printable ASCII characters) for safe checkout retries. Keys are scoped to the selected shop and retained with the sale. Repeating the same key and equivalent cart returns the original sale without another stock deduction. Reusing a key with a different cart returns `409`. Requests without a key retain the legacy non-idempotent behavior; clients should send a unique key for each intended checkout and reuse it only when retrying that same checkout.

The Sales & checkout page generates a printable invoice from the server-returned sale and immutable item/price snapshots. It includes the shop name, invoice reference (derived from the sale ID), issue timestamp, recorded-by user, line quantities and prices, total, and payment/cancellation status. Use **Print invoice** and choose the browser's **Save as PDF** destination to keep a PDF copy. Tax is explicitly not included until tax calculation is configured. Invoices are generated from the same shop-scoped sale record; no client-supplied prices are accepted.

Clients may cancel a completed sale with `POST /api/v1/sales/:saleId/cancel`. Cancellation is owner-only. The API locks the sale and its products, restores each sold quantity, and inserts a positive `sale_reversal` movement linked to the original sale in one transaction. Original sale items, prices, and totals are preserved; the sale is reported with status `cancelled`. Repeated cancellation returns `409` and cannot restore stock twice. If stock cannot be restored within the supported integer range, the transaction is rolled back.

### Dashboard and reports

All endpoints require a session and `X-Organization-Id`.

| Method | Path                                                                | Description                                                                                    |
| ------ | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/api/v1/dashboard`                                                 | Shop-local sales summary/trend, stock value, low-stock alerts, recent sales and stock activity |
| GET    | `/api/v1/reports?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`           | Shop-scoped report for an inclusive date range                                                 |
| GET    | `/api/v1/reports/sales.csv?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` | CSV export for the same date range                                                             |

The dashboard uses the selected shop's configured IANA timezone to determine today's sales and its seven-day trend. Stock value is the sum of on-hand quantity multiplied by each active product's recorded cost price; products with no cost price are excluded and counted separately when they have stock. The response includes up to six low-stock products and eight recent inventory movements (opening balances, receipts, sales, adjustments, and sale reversals), each with product and actor details. This is an inventory activity feed, not a general audit log of every application action.

Report dates must be real calendar dates, start must not be after end, and the range may span at most 367 inclusive days. Invalid ranges return `400`.

## Error responses

Errors use a JSON object with `success: false` and a human-readable `message`. Validation errors may include an `errors` object keyed by field. API errors include the request ID where provided by the request-context/error middleware.

Common status codes:

| Status | Meaning                                                                                    |
| ------ | ------------------------------------------------------------------------------------------ |
| 400    | Invalid JSON input, UUID, shop header, or report range                                     |
| 401    | Session is missing, invalid, expired, or revoked                                           |
| 403    | Origin is not trusted or the user lacks active shop access/role                            |
| 404    | Requested resource does not exist in the active shop                                       |
| 409    | Duplicate category name, category in use, insufficient stock, or an already-cancelled sale |
| 429    | Authentication rate limit exceeded                                                         |
| 500    | Unexpected server error; use the request ID when contacting an operator                    |
| 503    | Readiness check cannot reach a required dependency                                         |

## Example: list products

After obtaining a session cookie and organization UUID:

```bash
curl --include \
  --cookie "stockflow_session=<session-token>" \
  --header "X-Organization-Id: <organization-uuid>" \
  http://localhost:4000/api/v1/products
```

For browser clients, use credentialed fetch requests and let the browser manage the HttpOnly cookie. Do not read the session cookie from JavaScript.

## Scope and omissions

This reference covers the routes currently mounted by `apps/api/src/app.ts`. It is not a promise of endpoints that are only described in product or architecture plans. The current API does not expose member invitations or member management. Password reset and email verification routes are implemented. An OpenAPI document and generated client types have not yet been added.
##[group]Run pnpm lint
[36;1mpnpm lint[0m
shell: /usr/bin/bash -e {0}
env:
  DATABASE_URL: ***127.0.0.1:5432/stockflow
  SESSION_SECRET: stockflow-ci-test-session-secret-at-least-32-bytes
  RUN_DB_INTEGRATION: true
  PNPM_HOME: /home/runner/setup-pnpm/node_modules/.bin
##[endgroup]
$ eslint apps/api/src apps/web/src packages/contracts/src
##[group]Run pnpm --filter @stockflow/api db:migrate
[36;1mpnpm --filter @stockflow/api db:migrate[0m
shell: /usr/bin/bash -e {0}
env:
  DATABASE_URL: ***127.0.0.1:5432/stockflow
  SESSION_SECRET: stockflow-ci-test-session-secret-at-least-32-bytes
  RUN_DB_INTEGRATION: true
  PNPM_HOME: /home/runner/setup-pnpm/node_modules/.bin
##[endgroup]
$ drizzle-kit migrate --config=drizzle.config.ts
Reading config file '/home/runner/work/stockflow/stockflow/apps/api/drizzle.config.ts'
◇ injected env (0) from .env
Using 'postgres' driver for database querying
[⣷] applying migrations...[2K[1G[✓] migrations applied successfully!
##[group]Run pnpm --filter @stockflow/api test
[36;1mpnpm --filter @stockflow/api test[0m
shell: /usr/bin/bash -e {0}
env:
  DATABASE_URL: ***127.0.0.1:5432/stockflow
  SESSION_SECRET: stockflow-ci-test-session-secret-at-least-32-bytes
  RUN_DB_INTEGRATION: true
  PNPM_HOME: /home/runner/setup-pnpm/node_modules/.bin
##[endgroup]
$ pnpm --filter @stockflow/contracts build
$ tsc -p tsconfig.json
$ vitest run

[1m[30m[46m RUN [49m[39m[22m [36mv5.1.2 [39m[90m/home/runner/work/stockflow/stockflow/apps/api[39m

[90mstderr[2m | src/modules/sales/sales.idempotency.integration.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstderr[2m | src/modules/integration/categories.integration.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstderr[2m | src/modules/integration/postgres-workflows.integration.test.ts
[22m[39m◇ injected env (0) from ../../.env

 [32m✓[39m src/modules/sales/sales.idempotency.integration.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 197[2mms[22m[39m
[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"4b5020bd-6197-4973-aadd-e46de17d9cda","method":"POST","path":"/api/v1/categories","statusCode":201,"durationMs":25}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"edffa0dd-0279-48c7-860c-bd0962bcd468","method":"GET","path":"/api/v1/categories","statusCode":200,"durationMs":11}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"bb540307-03af-472b-9220-d69be35a8bcc","method":"GET","path":"/api/v1/categories","statusCode":200,"durationMs":4}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"da9324e9-13f5-482d-a43c-0704ae4a754e","method":"PATCH","path":"/api/v1/categories/ab0c0bed-b99b-4c59-9b25-e8601c2d9599","statusCode":200,"durationMs":8}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"1987ac90-ac94-4d0f-a446-f1446171b3e4","method":"PATCH","path":"/api/v1/categories/ab0c0bed-b99b-4c59-9b25-e8601c2d9599","statusCode":200,"durationMs":8}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"c5a6898f-99f0-4bb1-93a7-dea94452ffb9","method":"POST","path":"/api/v1/categories","statusCode":409,"durationMs":8}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"f47db188-dd65-40a4-a892-633f988171b7","method":"POST","path":"/api/v1/categories","statusCode":201,"durationMs":8}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"3f51e1f7-8867-40ff-8e36-cfa795d92c33","method":"PATCH","path":"/api/v1/categories/ab0c0bed-b99b-4c59-9b25-e8601c2d9599","statusCode":409,"durationMs":8}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"bb87a897-6d2a-4a22-b15e-c16096043f62","method":"POST","path":"/api/v1/categories","statusCode":400,"durationMs":6}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mreports ready when the migrated PostgreSQL database responds
[22m[39m{"level":"info","event":"http.request","requestId":"9d3fe547-f9b1-4c10-908e-458f6e6aa1e1","method":"GET","path":"/api/health/ready","statusCode":200,"durationMs":5}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"2f01492b-9048-44d4-8509-b33c76c1e7a0","method":"PATCH","path":"/api/v1/categories/ab0c0bed-b99b-4c59-9b25-e8601c2d9599","statusCode":404,"durationMs":8}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"658ec2c8-0ba6-4a81-94d8-307862555d6e","method":"DELETE","path":"/api/v1/categories/ab0c0bed-b99b-4c59-9b25-e8601c2d9599","statusCode":200,"durationMs":7}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mhandles shop-scoped category CRUD and duplicates
[22m[39m{"level":"info","event":"http.request","requestId":"e10bf676-fcdb-4e35-9bd0-770d1a49c21c","method":"DELETE","path":"/api/v1/categories/ab0c0bed-b99b-4c59-9b25-e8601c2d9599","statusCode":404,"durationMs":5}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mchecks member reads and staff mutation rights
[22m[39m{"level":"info","event":"http.request","requestId":"3666a3e3-fdc0-4013-9187-23c0ec20efa5","method":"GET","path":"/api/v1/categories","statusCode":200,"durationMs":5}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mchecks member reads and staff mutation rights
[22m[39m{"level":"info","event":"http.request","requestId":"e4b21c59-c59f-4940-9f73-549c661121f6","method":"POST","path":"/api/v1/categories","statusCode":403,"durationMs":5}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2mchecks member reads and staff mutation rights
[22m[39m{"level":"info","event":"http.request","requestId":"272f7de8-1ae7-4847-b2a4-8b4d22d32c20","method":"GET","path":"/api/v1/categories","statusCode":403,"durationMs":4}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"86e88763-6cdb-4580-92ed-98068116f176","method":"POST","path":"/api/v1/categories","statusCode":201,"durationMs":10}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"6dc1db62-7f7c-4be6-af06-4092f0b1ab2f","method":"POST","path":"/api/v1/categories","statusCode":201,"durationMs":7}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[90mstderr[2m | src/modules/products/inventory.routes.test.ts
[22m[39m{"level":"info","event":"http.request","requestId":"399515d1-4a06-46d3-a713-9abc8f13eed5","method":"POST","path":"/api/v1/products","statusCode":400,"durationMs":6}
[22m[39m◇ injected env (0) from ../../.env

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"64142c63-4c65-4e51-8c9e-ffa2eda3c987","method":"POST","path":"/api/v1/products","statusCode":404,"durationMs":6}


[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"bfd229c1-8ee3-4ee6-a6af-d81a1c888d7e","method":"POST","path":"/api/v1/products","statusCode":201,"durationMs":9}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"a5af0ea8-2f68-4cf0-9bf4-b0dce8de8f20","method":"DELETE","path":"/api/v1/categories/7c812456-47f1-4cdf-b6e5-9b6bb91b2e1d","statusCode":409,"durationMs":5}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"778e4c6f-3691-4e99-80ab-cc5e158caf92","method":"PATCH","path":"/api/v1/products/d44ff847-0a2a-4fbf-ba02-204fb898b95f","statusCode":200,"durationMs":10}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"2a7c7496-2d16-474c-83a6-8a85b66fcf45","method":"PATCH","path":"/api/v1/products/d44ff847-0a2a-4fbf-ba02-204fb898b95f","statusCode":200,"durationMs":6}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"7af50c8d-16f9-42e5-ad5e-f341dcd297b4","method":"PATCH","path":"/api/v1/products/d44ff847-0a2a-4fbf-ba02-204fb898b95f","statusCode":404,"durationMs":9}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mlogs in, receives stock, and completes checkout through authenticated API routes
[22m[39m{"level":"info","event":"http.request","requestId":"02f54ff7-a343-4108-b492-5f8d1f9aff2f","method":"POST","path":"/api/v1/auth/login","statusCode":403,"durationMs":120}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"fe8807d1-a0f4-4f88-b670-93eb51a8923e","method":"PATCH","path":"/api/v1/products/d44ff847-0a2a-4fbf-ba02-204fb898b95f","statusCode":200,"durationMs":6}

[90mstdout[2m | src/modules/integration/categories.integration.test.ts[2m > [22m[2mCategory API integration[2m > [22m[2massigns product categories and protects them
[22m[39m{"level":"info","event":"http.request","requestId":"8cb40808-955f-4592-93c0-1f3477049cae","method":"DELETE","path":"/api/v1/categories/7c812456-47f1-4cdf-b6e5-9b6bb91b2e1d","statusCode":200,"durationMs":4}

 [32m✓[39m src/modules/integration/categories.integration.test.ts [2m([22m[2m3 tests[22m[2m)[22m[33m 341[2mms[22m[39m
[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mdenies access to a suspended shop while preserving access to another shop
[22m[39m{"level":"info","event":"http.request","requestId":"d61ddc4b-6299-4784-ac45-fa23c17a41c3","method":"GET","path":"/api/v1/products","statusCode":403,"durationMs":4}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mdenies access to a suspended shop while preserving access to another shop
[22m[39m{"level":"info","event":"http.request","requestId":"49ab4e69-abe6-41b1-90cf-c51c274ed2b7","method":"GET","path":"/api/v1/products","statusCode":200,"durationMs":6}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mrequires authentication for stock history
[22m[39m{"level":"info","event":"http.request","requestId":"db22b80a-6687-4b06-b780-3539c92ccf17","method":"GET","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/movements","statusCode":401,"durationMs":5}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mrequires active shop membership for adjustments
[22m[39m{"level":"info","event":"http.request","requestId":"e1fdab06-5eb7-4ae9-9012-dff3af4a8aba","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments","statusCode":403,"durationMs":5}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mdenies staff from adjusting stock
[22m[39m{"level":"info","event":"http.request","requestId":"28da8b3e-cc05-4f7d-a59a-6cadf227d2a3","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments","statusCode":403,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mrejects zero adjustments and missing reasons
[22m[39m{"level":"info","event":"http.request","requestId":"ae2c5089-3462-42b1-a6bf-2525522834b4","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments","statusCode":400,"durationMs":2}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mrecords a validated adjustment for the active shop and actor
[22m[39m{"level":"info","event":"http.request","requestId":"f0d45187-93fb-4b00-966d-d26cdc6ee775","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments","statusCode":201,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mrequires an authorized shop member to record a receipt
[22m[39m{"level":"info","event":"http.request","requestId":"cc617cd8-32df-4e5c-9091-ea1d7aa3ca69","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/receipts","statusCode":403,"durationMs":0}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mdenies staff from recording stock receipts
[22m[39m{"level":"info","event":"http.request","requestId":"38fa2075-019b-4f80-bd2c-9d6f354dd958","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/receipts","statusCode":403,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mrejects zero receipts and missing reasons
[22m[39m{"level":"info","event":"http.request","requestId":"b6bce520-ac99-473a-af96-f31977834ae0","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/receipts","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mrecords a validated receipt for the active shop and actor
[22m[39m{"level":"info","event":"http.request","requestId":"101a1ee1-c0ab-4b85-b4fb-f995bcff0f03","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/receipts","statusCode":201,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mallows staff to view product movement history
[22m[39m{"level":"info","event":"http.request","requestId":"7bc18a46-bdb1-4ef7-a304-0354961284bf","method":"GET","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/movements","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mdenies staff from recording stock out
[22m[39m{"level":"info","event":"http.request","requestId":"3f25755f-acf8-4528-892f-dd2fd5642f8b","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/stock-outs","statusCode":403,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mvalidates positive stock-out quantities and reasons
[22m[39m{"level":"info","event":"http.request","requestId":"0efc4e87-c00d-49fd-9e41-bae2e69cbc8f","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/stock-outs","statusCode":400,"durationMs":2}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mrecords stock out for the active shop and signed-in user
[22m[39m{"level":"info","event":"http.request","requestId":"bde9a36f-1b87-4bbb-8c3c-6561f19cbf64","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/stock-outs","statusCode":201,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mlists paginated shop-wide movement history for staff
[22m[39m{"level":"info","event":"http.request","requestId":"c2d636e0-b1c5-4e39-9e75-dd7f51e9e06f","method":"GET","path":"/api/v1/products/movements","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/products/inventory.routes.test.ts[2m > [22m[2minventory routes[2m > [22m[2mpreserves stock conflict errors from the service
[22m[39m{"level":"info","event":"http.request","requestId":"9929fda6-55e6-40ab-b45b-844d8a6e6e72","method":"POST","path":"/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments","statusCode":409,"durationMs":2}

 [32m✓[39m src/modules/products/inventory.routes.test.ts [2m([22m[2m15 tests[22m[2m)[22m[32m 83[2mms[22m[39m
[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"fd16e1c4-e193-4ec8-ae6e-e872d45497f5","method":"POST","path":"/api/v1/products","statusCode":201,"durationMs":7}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"9b6c7ff3-9f65-4207-bec7-6d8517a3632a","method":"GET","path":"/api/v1/products","statusCode":200,"durationMs":5}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"86d191ee-c225-40a5-b89e-db97624f4693","method":"GET","path":"/api/v1/products","statusCode":200,"durationMs":7}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"905d68f7-75b9-440f-a4ea-0e1295cc89aa","method":"POST","path":"/api/v1/products/b1f245c0-7dbe-496b-a115-5f9b3ee382be/adjustments","statusCode":404,"durationMs":7}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"b2877ebe-dfab-4fde-a3f0-c49158e6f9e1","method":"GET","path":"/api/v1/products/b1f245c0-7dbe-496b-a115-5f9b3ee382be/movements","statusCode":404,"durationMs":4}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"fe68850b-01de-42af-8bda-2ff572419998","method":"POST","path":"/api/v1/sales","statusCode":404,"durationMs":6}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"194ba1bd-5ff0-456e-847a-878c1a839688","method":"POST","path":"/api/v1/products/b1f245c0-7dbe-496b-a115-5f9b3ee382be/adjustments","statusCode":201,"durationMs":6}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"9e4b0c6b-f582-4b37-ae41-db1902af2171","method":"POST","path":"/api/v1/sales","statusCode":201,"durationMs":10}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"f2d6f985-8382-4443-8d4d-d58b3e613c62","method":"GET","path":"/api/v1/sales/9d10df50-c1e0-407e-bd59-17341f20b0fa","statusCode":200,"durationMs":6}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"a9ce5f95-61fa-428d-b3d5-34fa2de07055","method":"GET","path":"/api/v1/sales/9d10df50-c1e0-407e-bd59-17341f20b0fa","statusCode":404,"durationMs":4}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"8b5ca0b0-5828-4110-863d-4c84c4f37cdb","method":"GET","path":"/api/v1/sales","statusCode":200,"durationMs":5}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"5a9b705b-3f50-4185-a189-b1dda152dcf5","method":"GET","path":"/api/v1/reports","statusCode":200,"durationMs":11}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mcompletes an authenticated shop workflow without leaking data across shops
[22m[39m{"level":"info","event":"http.request","requestId":"38988410-3b08-4fce-aa8a-9c642e91c677","method":"GET","path":"/api/v1/dashboard","statusCode":200,"durationMs":15}

[90mstderr[2m | src/modules/products/product.routes.test.ts
[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrevokes sessions on logout and rejects expired session tokens
[22m[39m◇ injected env (0) from ../../.env
[22m[39m{"level":"info","event":"http.request","requestId":"c95766da-0404-4de8-ac87-c74125669765","method":"GET","path":"/api/v1/auth/me","statusCode":200,"durationMs":2}


[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrevokes sessions on logout and rejects expired session tokens
[22m[39m{"level":"info","event":"http.request","requestId":"ed7a7f21-3048-4d73-a338-946678e4f466","method":"POST","path":"/api/v1/auth/logout","statusCode":200,"durationMs":2}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrevokes sessions on logout and rejects expired session tokens
[22m[39m{"level":"info","event":"http.request","requestId":"0c5694b7-8198-4926-9a5b-2bd8a20f6b1e","method":"GET","path":"/api/v1/auth/me","statusCode":401,"durationMs":2}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrevokes sessions on logout and rejects expired session tokens
[22m[39m{"level":"info","event":"http.request","requestId":"afc47b6f-75a3-4d18-bccc-65aa3998f53b","method":"GET","path":"/api/v1/auth/me","statusCode":401,"durationMs":1}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2menforces staff permissions and immediately revokes suspended shop access
[22m[39m{"level":"info","event":"http.request","requestId":"30f772e0-ddc5-455f-a350-3ac33327ea2b","method":"GET","path":"/api/v1/products","statusCode":200,"durationMs":8}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2menforces staff permissions and immediately revokes suspended shop access
[22m[39m{"level":"info","event":"http.request","requestId":"6b928f79-8989-4841-86f3-451216c836f7","method":"GET","path":"/api/v1/products/d716fd4d-0892-4fc0-835e-e0ad04bfcffa/movements","statusCode":200,"durationMs":5}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2menforces staff permissions and immediately revokes suspended shop access
[22m[39m{"level":"info","event":"http.request","requestId":"16f35bd1-a6e4-439e-9a8a-d1f91faadca2","method":"POST","path":"/api/v1/products","statusCode":403,"durationMs":3}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2menforces staff permissions and immediately revokes suspended shop access
[22m[39m{"level":"info","event":"http.request","requestId":"8358b50c-1512-4c5d-9f7a-7a6af61a12c9","method":"PATCH","path":"/api/v1/products/d716fd4d-0892-4fc0-835e-e0ad04bfcffa","statusCode":403,"durationMs":2}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2menforces staff permissions and immediately revokes suspended shop access
[22m[39m{"level":"info","event":"http.request","requestId":"0fef92ab-8e5d-4dde-95db-f90391f80ca8","method":"POST","path":"/api/v1/products/d716fd4d-0892-4fc0-835e-e0ad04bfcffa/adjustments","statusCode":403,"durationMs":3}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2menforces staff permissions and immediately revokes suspended shop access
[22m[39m{"level":"info","event":"http.request","requestId":"5d39b17a-891f-49fe-ad44-c2febf2a84d5","method":"POST","path":"/api/v1/sales","statusCode":201,"durationMs":7}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2menforces staff permissions and immediately revokes suspended shop access
[22m[39m{"level":"info","event":"http.request","requestId":"1207e7c0-96b6-4b66-8ad6-abb5c2fbd4d2","method":"GET","path":"/api/v1/products","statusCode":403,"durationMs":2}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2menforces staff permissions and immediately revokes suspended shop access
[22m[39m{"level":"info","event":"http.request","requestId":"e9b9f1da-35f4-4201-b025-fec2fcd1524c","method":"POST","path":"/api/v1/sales","statusCode":403,"durationMs":4}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrejects an otherwise valid session after its account is deactivated
[22m[39m{"level":"info","event":"http.request","requestId":"5e6612ca-baaf-43a7-aeac-cbba252196de","method":"GET","path":"/api/v1/auth/me","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrejects an otherwise valid session after its account is deactivated
[22m[39m{"level":"info","event":"http.request","requestId":"3a53805f-bf80-4fd1-b8c4-85fa6a4a3490","method":"GET","path":"/api/v1/auth/me","statusCode":401,"durationMs":1}

[90mstderr[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrotates the existing session during login and rejects the previous token
[22m[39mInitial email verification message could not be delivered.

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrotates the existing session during login and rejects the previous token
[22m[39m{"level":"info","event":"http.request","requestId":"77e48d48-089f-4687-9686-99edbc136f89","method":"POST","path":"/api/v1/auth/register","statusCode":201,"durationMs":51}

[90mstderr[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2muses the same login error for unknown, wrong-password, and inactive accounts
[22m[39mInitial email verification message could not be delivered.
[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2muses the same login error for unknown, wrong-password, and inactive accounts

[22m[39m{"level":"info","event":"http.request","requestId":"ea970754-1351-42ff-8c53-339d0caeaab5","method":"POST","path":"/api/v1/auth/register","statusCode":201,"durationMs":38}

[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mrequires authentication
[22m[39m{"level":"info","event":"http.request","requestId":"ab39ad17-03b2-4f6c-acf9-729a10bae2a5","method":"GET","path":"/api/v1/products","statusCode":401,"durationMs":7}

[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mrequires verified shop membership
[22m[39m{"level":"info","event":"http.request","requestId":"2b0416be-87ba-4fbf-b6a6-72b35115978f","method":"GET","path":"/api/v1/products","statusCode":403,"durationMs":1}

[90mstderr[2m | src/modules/sales/sales.routes.test.ts
[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mdenies staff from creating products
[22m[39m{"level":"info","event":"http.request","requestId":"48e48a56-80e7-4e39-891d-9f1f618e83bf","method":"POST","path":"/api/v1/products","statusCode":403,"durationMs":6}

[22m[39m◇ injected env (0) from ../../.env
[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mvalidates product input before creating
[22m[39m{"level":"info","event":"http.request","requestId":"ff7ab8d9-4b4a-4ab0-bb22-464349b234c4","method":"POST","path":"/api/v1/products","statusCode":400,"durationMs":2}


[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mallows staff to view products for the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"876e2da9-9ed4-4535-8407-265af772144f","method":"GET","path":"/api/v1/products","statusCode":200,"durationMs":2}

[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mvalidates product listing filters before querying
[22m[39m{"level":"info","event":"http.request","requestId":"d22fbe32-86ff-4cc2-9261-0a07544ba554","method":"GET","path":"/api/v1/products","statusCode":400,"durationMs":0}

[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mpasses validated search, pagination, and sorting to the service
[22m[39m{"level":"info","event":"http.request","requestId":"eafa3aff-88ff-427a-a4a7-87d81d56e946","method":"GET","path":"/api/v1/products","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mdenies staff from archiving products
[22m[39m{"level":"info","event":"http.request","requestId":"5bddd252-111d-4275-84b5-8b26b458fd0d","method":"POST","path":"/api/v1/products/product-1/archive","statusCode":403,"durationMs":0}

[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2marchives a product within the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"14b5e8c6-aa02-4111-ae74-988ee00ee710","method":"POST","path":"/api/v1/products/00000000-0000-4000-8000-000000000001/archive","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mrejects an invalid product identifier before archiving
[22m[39m{"level":"info","event":"http.request","requestId":"acd81fca-7e1d-4256-8c65-593a7f42ac0c","method":"POST","path":"/api/v1/products/not-a-uuid/archive","statusCode":400,"durationMs":0}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2muses the same login error for unknown, wrong-password, and inactive accounts
[22m[39m{"level":"info","event":"http.request","requestId":"30533eed-dbd4-4096-9f08-d4322d390c28","method":"POST","path":"/api/v1/auth/register","statusCode":409,"durationMs":39}

[90mstdout[2m | src/modules/products/product.routes.test.ts[2m > [22m[2mproduct routes[2m > [22m[2mcreates a product for the verified shop and signed-in user
[22m[39m{"level":"info","event":"http.request","requestId":"a431919f-c6a6-4133-a22e-6dacf59bfe3d","method":"POST","path":"/api/v1/products","statusCode":201,"durationMs":1}

 [32m✓[39m src/modules/products/product.routes.test.ts [2m([22m[2m11 tests[22m[2m)[22m[32m 62[2mms[22m[39m
[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2muses the same login error for unknown, wrong-password, and inactive accounts
[22m[39m{"level":"info","event":"http.request","requestId":"f3b1f30f-53c1-468c-9efe-81e5912de464","method":"POST","path":"/api/v1/auth/login","statusCode":401,"durationMs":41}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2muses the same login error for unknown, wrong-password, and inactive accounts
[22m[39m{"level":"info","event":"http.request","requestId":"a7c5d551-7c35-469c-9db7-56abae1170f3","method":"POST","path":"/api/v1/auth/login","statusCode":401,"durationMs":55}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2muses the same login error for unknown, wrong-password, and inactive accounts
[22m[39m{"level":"info","event":"http.request","requestId":"8fb82f29-d7ae-4a50-80b0-e471fba406a6","method":"POST","path":"/api/v1/auth/login","statusCode":401,"durationMs":25}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mrequires authentication and verified shop membership
[22m[39m{"level":"info","event":"http.request","requestId":"7b536795-fa7b-4ed2-92fb-036ac3e08cd6","method":"GET","path":"/api/v1/sales","statusCode":401,"durationMs":5}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mrequires authentication and verified shop membership
[22m[39m{"level":"info","event":"http.request","requestId":"afac2032-3df6-47e9-8b1d-29084481fda2","method":"GET","path":"/api/v1/sales","statusCode":403,"durationMs":1}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrejects duplicate product SKUs within the same shop
[22m[39m{"level":"info","event":"http.request","requestId":"a558dfda-4886-4b13-a05a-0dc89a5e0b56","method":"POST","path":"/api/v1/products","statusCode":201,"durationMs":6}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mrejects duplicate product SKUs within the same shop
[22m[39m{"level":"info","event":"http.request","requestId":"07ebc70e-5dc8-4148-95f5-5c0a5eab4e76","method":"POST","path":"/api/v1/products","statusCode":409,"durationMs":6}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mrejects empty carts and client-supplied prices
[22m[39m{"level":"info","event":"http.request","requestId":"4b3912d5-789e-4ae5-a005-734bb2c2e030","method":"POST","path":"/api/v1/sales","statusCode":400,"durationMs":8}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mrejects empty carts and client-supplied prices
[22m[39m{"level":"info","event":"http.request","requestId":"0c6b30a9-4223-4bb0-b906-041735a5a45e","method":"POST","path":"/api/v1/sales","statusCode":400,"durationMs":2}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mcreates a sale using the authenticated shop and validated cart
[22m[39m{"level":"info","event":"http.request","requestId":"f6254f81-2200-4528-bd57-025b6714b28c","method":"POST","path":"/api/v1/sales","statusCode":201,"durationMs":2}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mrejects an invalid idempotency key
[22m[39m{"level":"info","event":"http.request","requestId":"6ff29704-7e5a-4947-93ff-e99655dd7266","method":"POST","path":"/api/v1/sales","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mpasses an idempotency key to checkout
[22m[39m{"level":"info","event":"http.request","requestId":"0002b0ff-2a12-414d-88f0-7a5b39622af7","method":"POST","path":"/api/v1/sales","statusCode":201,"durationMs":1}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mreturns a conflict when creating a shop with an existing slug
[22m[39m{"level":"info","event":"http.request","requestId":"b4f797d8-acba-4946-8be8-905fa489f653","method":"POST","path":"/api/v1/organizations","statusCode":201,"durationMs":19}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mallows staff to record sales
[22m[39m{"level":"info","event":"http.request","requestId":"21c1ce35-b620-463e-973b-a3dab8637023","method":"POST","path":"/api/v1/sales","statusCode":201,"durationMs":1}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mallows only the owner to cancel a sale
[22m[39m{"level":"info","event":"http.request","requestId":"5b27ec62-9c3b-4687-adc9-74e2694dc892","method":"POST","path":"/api/v1/sales/22222222-2222-4222-8222-222222222222/cancel","statusCode":403,"durationMs":1}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mreturns a conflict when creating a shop with an existing slug
[22m[39m{"level":"info","event":"http.request","requestId":"b19a24ca-45ed-44f2-8c9c-f64389c98273","method":"POST","path":"/api/v1/organizations","statusCode":409,"durationMs":4}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mallows only the owner to cancel a sale
[22m[39m{"level":"info","event":"http.request","requestId":"40bce88b-0c70-4cb0-8203-8a1b80016e15","method":"POST","path":"/api/v1/sales/22222222-2222-4222-8222-222222222222/cancel","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mrejects an invalid sale ID before cancellation
[22m[39m{"level":"info","event":"http.request","requestId":"abe3977f-8a9b-40cb-9aa6-a0734455d45e","method":"POST","path":"/api/v1/sales/not-a-uuid/cancel","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mlists and reads sales in the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"a15b2339-41fc-49a7-9fa9-d8be99f57b6b","method":"GET","path":"/api/v1/sales","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mlists and reads sales in the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"9ed9330f-d4fd-409b-8d64-7bde7b5d4daa","method":"GET","path":"/api/v1/sales/22222222-2222-4222-8222-222222222222","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mupdates product details without changing stock or crossing shop boundaries
[22m[39m{"level":"info","event":"http.request","requestId":"88685701-15b6-431f-8c85-64d060b83fb3","method":"PATCH","path":"/api/v1/products/d716fd4d-0892-4fc0-835e-e0ad04bfcffa","statusCode":200,"durationMs":6}

[90mstdout[2m | src/modules/sales/sales.routes.test.ts[2m > [22m[2msales routes[2m > [22m[2mpreserves insufficient-stock conflicts from checkout
[22m[39m{"level":"info","event":"http.request","requestId":"67090021-e277-4a16-a03f-8e1d6a1e118f","method":"POST","path":"/api/v1/sales","statusCode":409,"durationMs":2}

 [32m✓[39m src/modules/sales/sales.routes.test.ts [2m([22m[2m10 tests[22m[2m)[22m[32m 74[2mms[22m[39m
[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mupdates product details without changing stock or crossing shop boundaries
[22m[39m{"level":"info","event":"http.request","requestId":"20f33959-d467-4bbf-9264-e17464082c73","method":"PATCH","path":"/api/v1/products/d716fd4d-0892-4fc0-835e-e0ad04bfcffa","statusCode":404,"durationMs":6}

[90mstdout[2m | src/modules/integration/postgres-workflows.integration.test.ts[2m > [22m[2mPostgreSQL workflow integration[2m > [22m[2mupdates product details without changing stock or crossing shop boundaries
[22m[39m{"level":"info","event":"http.request","requestId":"4152f5ae-3708-4aee-8010-c7950d1e22ea","method":"PATCH","path":"/api/v1/products/d716fd4d-0892-4fc0-835e-e0ad04bfcffa","statusCode":409,"durationMs":7}

 [31m❯[39m src/modules/integration/postgres-workflows.integration.test.ts [2m([22m[2m23 tests[22m[2m | [22m[31m2 failed[39m[2m)[22m[33m 1108[2mms[22m[39m
   [31m❯[39m PostgreSQL workflow integration [2m(23)[22m
     [32m✓[39m reports ready when the migrated PostgreSQL database responds[32m 19[2mms[22m[39m
[31m     [31m×[31m logs in, receives stock, and completes checkout through authenticated API routes[39m[32m 133[2mms[22m[39m
     [32m✓[39m isolates product reads and rejects cross-shop checkout[32m 19[2mms[22m[39m
     [32m✓[39m searches, sorts, and paginates products within the selected shop[32m 35[2mms[22m[39m
     [32m✓[39m denies access to a suspended shop while preserving access to another shop[32m 17[2mms[22m[39m
     [32m✓[39m blocks cross-shop stock mutations, movement reads, and sale reads[32m 20[2mms[22m[39m
     [32m✓[39m keeps stock balances, movements, and sale snapshots consistent[32m 14[2mms[22m[39m
     [32m✓[39m replays a checkout with the same idempotency key without deducting stock twice[32m 27[2mms[22m[39m
     [32m✓[39m does not deduct any item when a multi-product checkout has insufficient stock[32m 34[2mms[22m[39m
     [32m✓[39m rolls back a checkout when stock is insufficient[32m 19[2mms[22m[39m
     [32m✓[39m archives only zero-stock products and preserves historical records[32m 11[2mms[22m[39m
     [32m✓[39m completes an authenticated shop workflow without leaking data across shops[32m 112[2mms[22m[39m
     [32m✓[39m prevents concurrent checkouts from overselling the same product[32m 19[2mms[22m[39m
     [32m✓[39m revokes sessions on logout and rejects expired session tokens[32m 14[2mms[22m[39m
     [32m✓[39m enforces staff permissions and immediately revokes suspended shop access[32m 49[2mms[22m[39m
     [32m✓[39m rejects an otherwise valid session after its account is deactivated[32m 9[2mms[22m[39m
[31m     [31m×[31m rotates the existing session during login and rejects the previous token[39m[32m 53[2mms[22m[39m
     [32m✓[39m uses the same login error for unknown, wrong-password, and inactive accounts[32m 207[2mms[22m[39m
     [32m✓[39m rejects duplicate product SKUs within the same shop[32m 17[2mms[22m[39m
     [32m✓[39m returns a conflict when creating a shop with an existing slug[32m 29[2mms[22m[39m
     [32m✓[39m updates product details without changing stock or crossing shop boundaries[32m 32[2mms[22m[39m
     [32m✓[39m rejects checkout of an archived product without writing a sale[32m 10[2mms[22m[39m
     [32m✓[39m rejects unsafe monetary line totals and rolls back checkout writes[32m 19[2mms[22m[39m
[90mstderr[2m | src/modules/categories/category.routes.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstderr[2m | src/modules/auth/password-reset.service.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstdout[2m | src/modules/categories/category.routes.test.ts[2m > [22m[2mcategory routes[2m > [22m[2mrequires authenticated shop membership to list categories
[22m[39m{"level":"info","event":"http.request","requestId":"c5a882d8-5bf2-4c2f-ac48-35bde3ac9741","method":"GET","path":"/api/v1/categories","statusCode":403,"durationMs":6}

[90mstdout[2m | src/modules/categories/category.routes.test.ts[2m > [22m[2mcategory routes[2m > [22m[2mallows shop members to list categories only for the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"8afbd1ba-89b4-49d4-8fda-5916cc97524f","method":"GET","path":"/api/v1/categories","statusCode":200,"durationMs":2}

[90mstdout[2m | src/modules/categories/category.routes.test.ts[2m > [22m[2mcategory routes[2m > [22m[2mdenies staff from creating categories
[22m[39m{"level":"info","event":"http.request","requestId":"63a713d6-ddb7-445d-a2ff-da86b6dd4e0d","method":"POST","path":"/api/v1/categories","statusCode":403,"durationMs":7}

[90mstdout[2m | src/modules/categories/category.routes.test.ts[2m > [22m[2mcategory routes[2m > [22m[2mcreates a category for the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"2dd1d731-02e3-48a3-b1c0-f1f877fe6949","method":"POST","path":"/api/v1/categories","statusCode":201,"durationMs":1}

[90mstdout[2m | src/modules/categories/category.routes.test.ts[2m > [22m[2mcategory routes[2m > [22m[2mupdates a category within the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"4940a111-45d8-4b7c-b581-0bad91cee17d","method":"PATCH","path":"/api/v1/categories/00000000-0000-4000-8000-000000000001","statusCode":200,"durationMs":2}

[90mstdout[2m | src/modules/categories/category.routes.test.ts[2m > [22m[2mcategory routes[2m > [22m[2mdenies staff from deleting categories
[22m[39m{"level":"info","event":"http.request","requestId":"a1883f69-54f3-46f6-995c-7e34849edf86","method":"DELETE","path":"/api/v1/categories/00000000-0000-4000-8000-000000000001","statusCode":403,"durationMs":1}

[90mstdout[2m | src/modules/categories/category.routes.test.ts[2m > [22m[2mcategory routes[2m > [22m[2mdeletes a category scoped to the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"8db51fe3-720d-47b6-b629-95f05067c9b2","method":"DELETE","path":"/api/v1/categories/00000000-0000-4000-8000-000000000001","statusCode":200,"durationMs":1}

 [32m✓[39m src/modules/categories/category.routes.test.ts [2m([22m[2m7 tests[22m[2m)[22m[32m 57[2mms[22m[39m
[90mstderr[2m | src/modules/organizations/organization.routes.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstdout[2m | src/modules/organizations/organization.routes.test.ts[2m > [22m[2morganization routes[2m > [22m[2mrequires authentication to list shops
[22m[39m{"level":"info","event":"http.request","requestId":"d76de1c1-dd90-465e-afc0-bb313752ec2a","method":"GET","path":"/api/v1/organizations","statusCode":401,"durationMs":4}

[90mstdout[2m | src/modules/organizations/organization.routes.test.ts[2m > [22m[2morganization routes[2m > [22m[2mrequires authentication to create a shop
[22m[39m{"level":"info","event":"http.request","requestId":"faaffd4e-3c2e-4ffa-85a6-4d0991270d0a","method":"POST","path":"/api/v1/organizations","statusCode":401,"durationMs":5}

[90mstderr[2m | src/modules/auth/auth.routes.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstdout[2m | src/modules/organizations/organization.routes.test.ts[2m > [22m[2morganization routes[2m > [22m[2mvalidates shop details before calling the service
[22m[39m{"level":"info","event":"http.request","requestId":"54c9bccd-2418-4373-9524-c46dc9d5cfd3","method":"POST","path":"/api/v1/organizations","statusCode":400,"durationMs":15}

[90mstdout[2m | src/modules/organizations/organization.routes.test.ts[2m > [22m[2morganization routes[2m > [22m[2mcreates a shop for the authenticated user
[22m[39m{"level":"info","event":"http.request","requestId":"339b61a1-7f0e-4768-b7a8-23d44a307624","method":"POST","path":"/api/v1/organizations","statusCode":201,"durationMs":1}

[90mstdout[2m | src/modules/organizations/organization.routes.test.ts[2m > [22m[2morganization routes[2m > [22m[2mreturns a conflict when a shop URL is already taken
[22m[39m{"level":"info","event":"http.request","requestId":"aa17bebf-dd9f-4d88-af0b-2e2b07c1bbd8","method":"POST","path":"/api/v1/organizations","statusCode":409,"durationMs":2}

[90mstdout[2m | src/modules/organizations/organization.routes.test.ts[2m > [22m[2morganization routes[2m > [22m[2mlists organizations for the authenticated user
[22m[39m{"level":"info","event":"http.request","requestId":"5b8ae130-4fea-4569-868b-26095877780c","method":"GET","path":"/api/v1/organizations","statusCode":200,"durationMs":0}

 [32m✓[39m src/modules/organizations/organization.routes.test.ts [2m([22m[2m6 tests[22m[2m)[22m[32m 54[2mms[22m[39m
[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mrejects cookie-authenticated mutations without a trusted origin
[22m[39m{"level":"info","event":"http.request","requestId":"2e6c9dda-e891-4d00-9eb8-884632d0769b","method":"POST","path":"/api/v1/auth/logout","statusCode":403,"durationMs":3}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mvalidates registration input before accessing persistence
[22m[39m{"level":"info","event":"http.request","requestId":"58dc4580-d5f7-4ca0-9c98-41a4ef253dc5","method":"POST","path":"/api/v1/auth/register","statusCode":400,"durationMs":8}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mrequires a session before account deletion
[22m[39m{"level":"info","event":"http.request","requestId":"372f26b5-0d40-4355-91d9-cfacf0231d8b","method":"DELETE","path":"/api/v1/profile","statusCode":401,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mrequires a session before shop deletion
[22m[39m{"level":"info","event":"http.request","requestId":"343ee715-7e8f-44d3-b156-8dd6377db704","method":"DELETE","path":"/api/v1/organizations/11111111-1111-4111-8111-111111111111","statusCode":401,"durationMs":0}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mdoes not authenticate a request without a session cookie
[22m[39m{"level":"info","event":"http.request","requestId":"a41f6a19-4369-40df-9e46-343e54ea3506","method":"GET","path":"/api/v1/auth/me","statusCode":401,"durationMs":0}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"7f806ae0-f27c-4f80-acb8-102ec904f299","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"7d85892d-3db0-4c8f-88de-4d42a4c98e2e","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"ddd072d8-a34e-45c6-a5f1-4f61d5dbe606","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"8a37e4c4-40e6-405f-bd2e-ed19ad2e0aaf","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"c1bbf913-67b8-40be-bf3d-49cda6ffbe07","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":0}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"228f9933-de72-42b6-8136-64bce6785957","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":0}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"eda267c4-3e0c-4424-8077-1b52e1ee0c8b","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":0}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"8354c7ed-efd9-4639-8083-3b64ab8b70cb","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"7f9109e0-3321-42b3-86e6-4c8b30d602b0","method":"POST","path":"/api/v1/auth/login","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mthrottles repeated credential submissions from the same client
[22m[39m{"level":"info","event":"http.request","requestId":"1f5db32b-155b-4974-8fd4-6e20e59d6e68","method":"POST","path":"/api/v1/auth/login","statusCode":429,"durationMs":0}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mvalidates password reset request email addresses
[22m[39m{"level":"info","event":"http.request","requestId":"ee475b19-ff07-42e0-9794-202f0ab54381","method":"POST","path":"/api/v1/auth/password-reset/request","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mrejects malformed email verification tokens before persistence is accessed
[22m[39m{"level":"info","event":"http.request","requestId":"c75deaf6-4b0c-4efc-bec7-a1b9ca60b7d9","method":"POST","path":"/api/v1/auth/verify-email","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mvalidates verification resend email addresses
[22m[39m{"level":"info","event":"http.request","requestId":"6138763a-88b6-4c2f-80a1-af34af66824d","method":"POST","path":"/api/v1/auth/verify-email/resend","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mrejects malformed reset tokens before persistence is accessed
[22m[39m{"level":"info","event":"http.request","requestId":"5450c3b8-7367-4794-8833-f55a860c59f7","method":"POST","path":"/api/v1/auth/password-reset/confirm","statusCode":400,"durationMs":2}

[90mstdout[2m | src/modules/auth/auth.routes.test.ts[2m > [22m[2mauthentication routes[2m > [22m[2mclears the session cookie on sign-out even when already signed out
[22m[39m{"level":"info","event":"http.request","requestId":"218dfaec-9221-48e8-bfb4-ecc71df30ce7","method":"POST","path":"/api/v1/auth/logout","statusCode":200,"durationMs":1}

 [32m✓[39m src/modules/auth/auth.routes.test.ts [2m([22m[2m11 tests[22m[2m)[22m[32m 75[2mms[22m[39m
[90mstderr[2m | src/modules/reports/reports.routes.test.ts
[22m[39m◇ injected env (0) from ../../.env

 [32m✓[39m src/modules/auth/password-reset.service.test.ts [2m([22m[2m2 tests[22m[2m)[22m[33m 637[2mms[22m[39m
   [32m✓[39m password reset service integration [2m(2)[22m
     [33m[2m✓[22m[39m uses a single-use token and revokes all existing sessions[33m 522[2mms[22m[39m
 [32m✓[39m src/config/env-schema.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 12[2mms[22m[39m
[90mstdout[2m | src/modules/reports/reports.routes.test.ts[2m > [22m[2mshop reports routes[2m > [22m[2mrequires authentication and shop membership
[22m[39m{"level":"info","event":"http.request","requestId":"2e9451e6-0d47-4be3-ab3f-dd4168114f71","method":"GET","path":"/api/v1/reports","statusCode":401,"durationMs":4}

[90mstdout[2m | src/modules/reports/reports.routes.test.ts[2m > [22m[2mshop reports routes[2m > [22m[2mrequires authentication and shop membership
[22m[39m{"level":"info","event":"http.request","requestId":"d5f0b4e4-45bf-495a-9729-dd643fe0826c","method":"GET","path":"/api/v1/reports","statusCode":403,"durationMs":1}

[90mstdout[2m | src/modules/reports/reports.routes.test.ts[2m > [22m[2mshop reports routes[2m > [22m[2mvalidates date ranges before querying
[22m[39m{"level":"info","event":"http.request","requestId":"1f126491-8837-41fd-83e1-91fa3e090ae8","method":"GET","path":"/api/v1/reports","statusCode":400,"durationMs":1}

[90mstdout[2m | src/modules/reports/reports.routes.test.ts[2m > [22m[2mshop reports routes[2m > [22m[2mreturns the report for the active shop only
[22m[39m{"level":"info","event":"http.request","requestId":"dca70e05-2362-4294-bbd4-74b7fa8e8dc1","method":"GET","path":"/api/v1/reports","statusCode":200,"durationMs":1}

[90mstdout[2m | src/modules/reports/reports.routes.test.ts[2m > [22m[2mshop reports routes[2m > [22m[2mexports CSV for the same shop-scoped range
[22m[39m{"level":"info","event":"http.request","requestId":"74d4fc0d-7bd7-4063-aee4-9e328bd60113","method":"GET","path":"/api/v1/reports/sales.csv","statusCode":200,"durationMs":0}

[90mstdout[2m | src/modules/reports/reports.routes.test.ts[2m > [22m[2mshop reports routes[2m > [22m[2mexports a PDF for the authenticated shop and selected date range
[22m[39m{"level":"info","event":"http.request","requestId":"bd704021-3ef4-486c-a4cd-9d2c26f74643","method":"GET","path":"/api/v1/reports/sales.pdf","statusCode":200,"durationMs":0}

 [32m✓[39m src/modules/reports/reports.routes.test.ts [2m([22m[2m5 tests[22m[2m)[22m[32m 35[2mms[22m[39m
[90mstderr[2m | src/modules/dashboard/dashboard.routes.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstderr[2m | src/middleware/trusted-origin.middleware.test.ts
[22m[39m◇ injected env (0) from ../../.env

 [32m✓[39m src/modules/organizations/organization-context.middleware.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 47[2mms[22m[39m
[90mstdout[2m | src/modules/dashboard/dashboard.routes.test.ts[2m > [22m[2mdashboard routes[2m > [22m[2mrequires authentication and verified shop membership
[22m[39m{"level":"info","event":"http.request","requestId":"b29244ca-c6f7-44c5-96d7-7a585d28c098","method":"GET","path":"/api/v1/dashboard","statusCode":401,"durationMs":6}

[90mstdout[2m | src/modules/dashboard/dashboard.routes.test.ts[2m > [22m[2mdashboard routes[2m > [22m[2mrequires authentication and verified shop membership
[22m[39m{"level":"info","event":"http.request","requestId":"8338d1f8-9c18-4fd9-a51f-152aba956acb","method":"GET","path":"/api/v1/dashboard","statusCode":403,"durationMs":2}

[90mstdout[2m | src/modules/dashboard/dashboard.routes.test.ts[2m > [22m[2mdashboard routes[2m > [22m[2mreturns dashboard metrics scoped to the active shop
[22m[39m{"level":"info","event":"http.request","requestId":"5885983b-1d5d-433e-998f-99b1a4fc8aa8","method":"GET","path":"/api/v1/dashboard","statusCode":200,"durationMs":1}

 [32m✓[39m src/modules/dashboard/dashboard.routes.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 36[2mms[22m[39m
[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects POST mutations when the Origin header is missing
[22m[39m{"level":"info","event":"http.request","requestId":"a46ab6d1-de49-4b5e-8518-917c8f6e79d0","method":"POST","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":4}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects PUT mutations when the Origin header is missing
[22m[39m{"level":"info","event":"http.request","requestId":"c25070a8-f1fe-458b-9fa6-3b364f08c25d","method":"PUT","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":1}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects PATCH mutations when the Origin header is missing
[22m[39m{"level":"info","event":"http.request","requestId":"f3d3b66b-54bb-4f85-84d3-49f9a9bfa707","method":"PATCH","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":1}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects DELETE mutations when the Origin header is missing
[22m[39m{"level":"info","event":"http.request","requestId":"9b7b7448-e949-4da7-b97f-f059266b9680","method":"DELETE","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":1}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects a non-exact trusted origin: https://untrusted.example
[22m[39m{"level":"info","event":"http.request","requestId":"73a67c90-93b0-4ab3-833a-974befd5cd2e","method":"POST","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":1}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects a non-exact trusted origin: https://localhost:5173
[22m[39m{"level":"info","event":"http.request","requestId":"07ed7bce-22e7-4be7-84cc-bb392f29d72d","method":"POST","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":0}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects a non-exact trusted origin: http://localhost:5174
[22m[39m{"level":"info","event":"http.request","requestId":"4145dc12-04a9-447e-b6b7-0b4a4e8897eb","method":"POST","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":1}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects a non-exact trusted origin: http://localhost:5173/
[22m[39m{"level":"info","event":"http.request","requestId":"3f2aaa90-86dd-467c-8c0f-359c98c2b970","method":"POST","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":1}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mrejects a non-exact trusted origin: null
[22m[39m{"level":"info","event":"http.request","requestId":"af47112f-2920-48af-8bf8-a8c4fa9bc223","method":"POST","path":"/api/v1/security-origin-test","statusCode":403,"durationMs":0}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mallows POST mutations with the configured origin to reach routing
[22m[39m{"level":"info","event":"http.request","requestId":"6f58c555-610c-41d3-8865-709863149055","method":"POST","path":"/api/v1/security-origin-test","statusCode":404,"durationMs":7}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mallows PUT mutations with the configured origin to reach routing
[22m[39m{"level":"info","event":"http.request","requestId":"06c81372-d36e-41d2-9768-adf47eceaab0","method":"PUT","path":"/api/v1/security-origin-test","statusCode":404,"durationMs":1}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mallows PATCH mutations with the configured origin to reach routing
[22m[39m{"level":"info","event":"http.request","requestId":"54fc41c1-eed2-4250-9a65-cd70938d15c7","method":"PATCH","path":"/api/v1/security-origin-test","statusCode":404,"durationMs":0}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mallows DELETE mutations with the configured origin to reach routing
[22m[39m{"level":"info","event":"http.request","requestId":"64f59142-26d9-4db3-ac46-33fbce51a0c6","method":"DELETE","path":"/api/v1/security-origin-test","statusCode":404,"durationMs":1}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mprotects authentication endpoints before validating their payload
[22m[39m{"level":"info","event":"http.request","requestId":"61f69040-79a6-4ef4-b327-d92f01552db0","method":"POST","path":"/api/v1/auth/register","statusCode":403,"durationMs":0}

[90mstdout[2m | src/middleware/trusted-origin.middleware.test.ts[2m > [22m[2mtrusted origin protection[2m > [22m[2mdoes not require an origin for read-only requests
[22m[39m{"level":"info","event":"http.request","requestId":"20bc753e-d768-4906-8e50-d4f477d59e1e","method":"GET","path":"/api/v1/products","statusCode":401,"durationMs":0}

 [32m✓[39m src/middleware/trusted-origin.middleware.test.ts [2m([22m[2m15 tests[22m[2m)[22m[32m 66[2mms[22m[39m
 [32m✓[39m src/modules/organizations/organization-role.middleware.test.ts [2m([22m[2m4 tests[22m[2m)[22m[32m 42[2mms[22m[39m
[90mstderr[2m | src/routes/health.routes.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstderr[2m | src/middleware/request-context.middleware.test.ts
[22m[39m◇ injected env (0) from ../../.env

[90mstderr[2m | src/middleware/error.middleware.test.ts
[22m[39m◇ injected env (0) from ../../.env

 [32m✓[39m src/middleware/error.middleware.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 12[2mms[22m[39m
[90mstdout[2m | src/routes/health.routes.test.ts[2m > [22m[2mGET /api/health[2m > [22m[2mshould return a successful liveness response
[22m[39m{"level":"info","event":"http.request","requestId":"a803f5d8-ee79-4457-b611-b0a7cbb7f06f","method":"GET","path":"/api/health","statusCode":200,"durationMs":5}

[90mstdout[2m | src/routes/health.routes.test.ts[2m > [22m[2mGET /api/health/ready[2m > [22m[2mreturns ready when the database responds
[22m[39m{"level":"info","event":"http.request","requestId":"27147ab0-fcf3-4497-b6b5-1bb863823f3f","method":"GET","path":"/api/health/ready","statusCode":200,"durationMs":1}

[90mstderr[2m | src/routes/health.routes.test.ts[2m > [22m[2mGET /api/health/ready[2m > [22m[2mreturns a generic 503 when the database is unavailable
[22m[39m{"level":"error","event":"health.readiness.failed","requestId":"7e8a9320-9b2c-4813-a827-047be3d5da90"}

[90mstdout[2m | src/routes/health.routes.test.ts[2m > [22m[2mGET /api/health/ready[2m > [22m[2mreturns a generic 503 when the database is unavailable
[22m[39m{"level":"info","event":"http.request","requestId":"7e8a9320-9b2c-4813-a827-047be3d5da90","method":"GET","path":"/api/health/ready","statusCode":503,"durationMs":2}

 [32m✓[39m src/routes/health.routes.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 39[2mms[22m[39m
 [32m✓[39m src/middleware/request-context.middleware.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 28[2mms[22m[39m
[90mstdout[2m | src/monitoring/sentry.test.ts[2m > [22m[2mreportServerError[2m > [22m[2msends a minimized event to Sentry
[90mstderr[2m | src/monitoring/sentry.test.ts[2m > [22m[2mreportServerError[2m > [22m[2mdoes not throw when monitoring is unavailable
[22m[39m{"level":"info","event":"sentry.delivery","outcome":"accepted","component":"stockflow-api","eventId":"23f751d0bdb646ecb51665ce513b7585"}
[22m[39m{"level":"error","event":"sentry.delivery","outcome":"failed","component":"stockflow-api","eventId":"8aa98cf9663342ab84ec67fe08c988a1","reason":"Error"}


 [32m✓[39m src/monitoring/sentry.test.ts [2m([22m[2m2 tests[22m[2m)[22m[32m 12[2mms[22m[39m
 [32m✓[39m src/modules/sales/sales.schemas.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 6[2mms[22m[39m
[90mstderr[2m | src/modules/reports/reports.service.test.ts
[22m[39m◇ injected env (0) from ../../.env

 [32m✓[39m src/modules/products/product.schemas.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 7[2mms[22m[39m
 [32m✓[39m src/modules/reports/reports.service.test.ts [2m([22m[2m9 tests[22m[2m)[22m[32m 6[2mms[22m[39m
 [32m✓[39m src/modules/organizations/organization.schemas.test.ts [2m([22m[2m3 tests[22m[2m)[22m[32m 26[2mms[22m[39m
 [32m✓[39m src/middleware/api-rate-limit.middleware.test.ts [2m([22m[2m1 test[22m[2m)[22m[32m 26[2mms[22m[39m

[31m⎯⎯⎯⎯⎯⎯⎯[39m[1m[41m Failed Tests 2 [49m[22m[31m⎯⎯⎯⎯⎯⎯⎯[39m

[41m[1m FAIL [22m[49m src/modules/integration/postgres-workflows.integration.test.ts[2m > [22mPostgreSQL workflow integration[2m > [22mlogs in, receives stock, and completes checkout through authenticated API routes
[31m[1mAssertionError[22m: expected 403 to be 200 // Object.is equality[39m

[32m- Expected[39m
[31m+ Received[39m

[32m- 200[39m
[31m+ 403[39m

[36m [2m❯[22m src/modules/integration/postgres-workflows.integration.test.ts:[2m154:26[22m[39m
    [90m152|[39m       })[33m;[39m
    [90m153|[39m
    [90m154|[39m     [34mexpect[39m(login[33m.[39mstatus)[33m.[39m[34mtoBe[39m([34m200[39m)[33m;[39m
    [90m   |[39m                          [31m^[39m
    [90m155|[39m     [34mexpect[39m(login[33m.[39mbody)[33m.[39m[34mtoMatchObject[39m({
    [90m156|[39m       success[33m:[39m [35mtrue[39m[33m,[39m

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/2]⎯[22m[39m

[41m[1m FAIL [22m[49m src/modules/integration/postgres-workflows.integration.test.ts[2m > [22mPostgreSQL workflow integration[2m > [22mrotates the existing session during login and rejects the previous token
[31m[1mError[22m: Registration did not issue a session cookie.[39m
[36m [2m❯[22m src/modules/integration/postgres-workflows.integration.test.ts:[2m1062:13[22m[39m
    [90m1060|[39m       registration[33m.[39mheaders[[32m"set-cookie"[39m][33m?.[39m[[34m0[39m][33m?.[39m[34msplit[39m([32m";"[39m)[[34m0[39m][33m;[39m

    [90m1061|[39m     [35mif[39m ([33m![39moriginalCookie) {
[2m Test Files [22m [1m[31m1 failed[39m[22m[2m | [22m[1m[32m24 passed[39m[22m[90m (25)[39m
    [90m1062|[39m       [35mthrow[39m [35mnew[39m [33mError[39m([32m"Registration did not issue a session cookie."[39m)[33m;[39m
[2m      Tests [22m [1m[31m2 failed[39m[22m[2m | [22m[1m[32m155 passed[39m[22m[90m (157)[39m
    [90m   |[39m             [31m^[39m
[2m   Start at [22m 07:51:15
    [90m1063|[39m     }
[2m   Duration [22m 4.21s[2m (import 57%, tests 33%, transform 9%, worker 1%)[22m
    [90m1064|[39m

[31m[2m⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/2]⎯[22m[39m


[2m    Isolate [22m [33m25 workers spawned[39m[2m · ~108ms startup each (spawn + environment, per file)[22m
[2m            [22m [2mat least ~795ms faster with [22m[33misolate: false[39m[2m — reuses workers across files instead of one per file[22m


##[error]AssertionError: expected 403 to be 200 // Object.is equality

- Expected
+ Received

- 200
+ 403

 ❯ src/modules/integration/postgres-workflows.integration.test.ts:154:26



##[error]Error: Registration did not issue a session cookie.
 ❯ src/modules/integration/postgres-workflows.integration.test.ts:1062:13


[ELIFECYCLE] Test failed. See above for more details.
Error: ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL

  × "pnpm recursive run" failed in /home/runner/work/stockflow/stockflow/apps/api

##[error]Process completed with exit code 1.
Post job cleanup.
Pruning is unnecessary.
Post job cleanup.
[command]/usr/bin/git version
git version 2.56.1
Temporarily overriding HOME='/home/runner/work/_temp/657e0b45-edfe-4b79-bbb2-b9f732873788' before making global git config changes
Adding repository directory to the temporary git global config as a safe directory
[command]/usr/bin/git config --global --add safe.directory /home/runner/work/stockflow/stockflow
Removing SSH command configuration
[command]/usr/bin/git config --local --name-only --get-regexp core\.sshCommand
[command]/usr/bin/git submodule foreach --recursive sh -c "git config --local --name-only --get-regexp 'core\.sshCommand' && git config --local --unset-all 'core.sshCommand' || :"
Removing HTTP extra header
[command]/usr/bin/git config --local --name-only --get-regexp http\.https\:\/\/github\.com\/\.extraheader
[command]/usr/bin/git submodule foreach --recursive sh -c "git config --local --name-only --get-regexp 'http\.https\:\/\/github\.com\/\.extraheader' && git config --local --unset-all 'http.https://github.com/.extraheader' || :"
Removing includeIf entries pointing to credentials config files
[command]/usr/bin/git config --local --name-only --get-regexp ^includeIf\.gitdir:
includeif.gitdir:/home/runner/work/stockflow/stockflow/.git.path
includeif.gitdir:/home/runner/work/stockflow/stockflow/.git/worktrees/*.path
includeif.gitdir:/github/workspace/.git.path
includeif.gitdir:/github/workspace/.git/worktrees/*.path
[command]/usr/bin/git config --local --get-all includeif.gitdir:/home/runner/work/stockflow/stockflow/.git.path
/home/runner/work/_temp/git-credentials-a23c8a64-4ca6-4147-afd9-968424960f7c.config
[command]/usr/bin/git config --local --unset includeif.gitdir:/home/runner/work/stockflow/stockflow/.git.path \/home\/runner\/work\/_temp\/git\-credentials\-a23c8a64\-4ca6\-4147\-afd9\-968424960f7c\.config
[command]/usr/bin/git config --local --get-all includeif.gitdir:/home/runner/work/stockflow/stockflow/.git/worktrees/*.path
/home/runner/work/_temp/git-credentials-a23c8a64-4ca6-4147-afd9-968424960f7c.config
[command]/usr/bin/git config --local --unset includeif.gitdir:/home/runner/work/stockflow/stockflow/.git/worktrees/*.path \/home\/runner\/work\/_temp\/git\-credentials\-a23c8a64\-4ca6\-4147\-afd9\-968424960f7c\.config
[command]/usr/bin/git config --local --get-all includeif.gitdir:/github/workspace/.git.path
/github/runner_temp/git-credentials-a23c8a64-4ca6-4147-afd9-968424960f7c.config
[command]/usr/bin/git config --local --unset includeif.gitdir:/github/workspace/.git.path \/github\/runner_temp\/git\-credentials\-a23c8a64\-4ca6\-4147\-afd9\-968424960f7c\.config
[command]/usr/bin/git config --local --get-all includeif.gitdir:/github/workspace/.git/worktrees/*.path
/github/runner_temp/git-credentials-a23c8a64-4ca6-4147-afd9-968424960f7c.config
[command]/usr/bin/git config --local --unset includeif.gitdir:/github/workspace/.git/worktrees/*.path \/github\/runner_temp\/git\-credentials\-a23c8a64\-4ca6\-4147\-afd9\-968424960f7c\.config
[command]/usr/bin/git submodule foreach --recursive git config --local --show-origin --name-only --get-regexp remote.origin.url
Removing credentials config '/home/runner/work/_temp/git-credentials-a23c8a64-4ca6-4147-afd9-968424960f7c.config'
Print service container logs: d61516afea5c42238efebe70f9cf6658_postgres17_068bfd
##[command]/usr/bin/docker logs --details 5fb9f18f6764403f3cc1601438ed5b0be8fc3cd087bde4dd49483207f179fd97
 The files belonging to this database system will be owned by user "postgres".
 initdb: warning: enabling "trust" authentication for local connections
 This user must also own the server process.
 initdb: hint: You can change this by editing pg_hba.conf or using the option -A, or --auth-local and --auth-host, the next time you run initdb.
 2026-12-28 07:50:36.233 UTC [1] LOG:  starting PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1) on x86_64-pc-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
 2026-12-28 07:50:36.233 UTC [1] LOG:  listening on IPv4 address "0.0.0.0", port 5432
 2026-12-28 07:50:36.233 UTC [1] LOG:  listening on IPv6 address "::", port 5432
 2026-12-28 07:50:36.234 UTC [1] LOG:  listening on Unix socket "/var/run/postgresql/.s.PGSQL.5432"
 2026-12-28 07:50:36.236 UTC [64] LOG:  database system was shut down at 2026-12-28 07:50:36 UTC
 2026-12-28 07:50:36.239 UTC [1] LOG:  database system is ready to accept connections
 2026-12-28 07:51:16.741 UTC [110] ERROR:  update or delete on table "categories" violates foreign key constraint "products_organization_category_fk" on table "products"
 2026-12-28 07:51:16.741 UTC [110] DETAIL:  Key (organization_id, id)=(0118021b-2976-4ad4-a366-e638339a2653, 7c812456-47f1-4cdf-b6e5-9b6bb91b2e1d) is still referenced from table "products".
 2026-12-28 07:51:16.741 UTC [110] STATEMENT:  delete from "categories" where ("categories"."id" = $1 and "categories"."organization_id" = $2) returning "id"
 2026-12-28 07:51:17.315 UTC [112] ERROR:  duplicate key value violates unique constraint "users_email_normalized_uidx"
 2026-12-28 07:51:17.315 UTC [112] DETAIL:  Key (email_normalized)=(account-check-3ef702ef-cdd3-44f2-bbe1-a19dcde41e10@example.test) already exists.
 2026-12-28 07:51:17.315 UTC [112] STATEMENT:  insert into "users" ("id", "email_normalized", "password_hash", "first_name", "last_name", "email_verified_at", "is_active", "created_at", "updated_at") values (default, $1, $2, $3, $4, $5, default, default, default) returning "id", "email_normalized", "first_name", "last_name"
 2026-12-28 07:51:17.456 UTC [112] ERROR:  duplicate key value violates unique constraint "products_organization_sku_uidx"
 2026-12-28 07:51:17.456 UTC [112] DETAIL:  Key (organization_id, sku)=(17c83249-c202-43d6-9b22-539b638205a3, DUPLICATE-3A756B2D) already exists.
 2026-12-28 07:51:17.456 UTC [112] STATEMENT:  insert into "products" ("id", "organization_id", "category_id", "name", "sku", "description", "selling_price_minor", "cost_price_minor", "unit", "on_hand_quantity", "reorder_level", "is_active", "created_at", "updated_at") values (default, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, default, default, default) returning "id", "name", "sku", "description", "category_id", "selling_price_minor", "cost_price_minor", "unit", "on_hand_quantity", "reorder_level", "is_active", "created_at"
 2026-12-28 07:51:17.484 UTC [112] ERROR:  duplicate key value violates unique constraint "organizations_slug_uidx"
 2026-12-28 07:51:17.484 UTC [112] DETAIL:  Key (slug)=(duplicate-shop-d3fed37c-9968-49ca-a0ad-02da65e27058) already exists.
 2026-12-28 07:51:17.484 UTC [112] STATEMENT:  insert into "organizations" ("id", "name", "slug", "currency_code", "timezone", "status", "created_at", "updated_at") values (default, $1, $2, $3, $4, default, default, default) returning "id", "name", "slug", "currency_code", "timezone", "created_at"
 2026-12-28 07:51:17.518 UTC [112] ERROR:  duplicate key value violates unique constraint "products_organization_sku_uidx"
 2026-12-28 07:51:17.518 UTC [112] DETAIL:  Key (organization_id, sku)=(17c83249-c202-43d6-9b22-539b638205a3, EDIT-CONFLICT-AA4E4F3D) already exists.
 2026-12-28 07:51:17.518 UTC [112] STATEMENT:  update "products" set "sku" = $1, "updated_at" = $2 where ("products"."id" = $3 and "products"."organization_id" = $4 and "products"."is_active" = $5) returning "id", "name", "sku", "description", "category_id", "selling_price_minor", "cost_price_minor", "unit", "on_hand_quantity", "reorder_level", "is_active", "created_at"
 
 The database cluster will be initialized with locale "en_US.utf8".
 The default database encoding has accordingly been set to "UTF8".
 The default text search configuration will be set to "english".
 
 Data page checksums are disabled.
 
 fixing permissions on existing directory /var/lib/postgresql/data ... ok
 creating subdirectories ... ok
 selecting dynamic shared memory implementation ... posix
 selecting default "max_connections" ... 100
 selecting default "shared_buffers" ... 128MB
 selecting default time zone ... Etc/UTC
 creating configuration files ... ok
 running bootstrap script ... ok
 performing post-bootstrap initialization ... ok
 syncing data to disk ... ok
 
 
 Success. You can now start the database server using:
 
     pg_ctl -D /var/lib/postgresql/data -l logfile start
 
 waiting for server to start....2026-12-28 07:50:35.953 UTC [48] LOG:  starting PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1) on x86_64-pc-linux-gnu, compiled by gcc (Debian 14.2.0-19) 14.2.0, 64-bit
 2026-12-28 07:50:35.953 UTC [48] LOG:  listening on Unix socket "/var/run/postgresql/.s.PGSQL.5432"
 2026-12-28 07:50:35.955 UTC [51] LOG:  database system was shut down at 2026-12-28 07:50:35 UTC
 2026-12-28 07:50:35.958 UTC [48] LOG:  database system is ready to accept connections
  done
 server started
 CREATE DATABASE
 
 
 /usr/local/bin/docker-entrypoint.sh: ignoring /docker-entrypoint-initdb.d/*
 
 waiting for server to shut down...2026-12-28 07:50:36.118 UTC [48] LOG:  received fast shutdown request
 .2026-12-28 07:50:36.119 UTC [48] LOG:  aborting any active transactions
 2026-12-28 07:50:36.121 UTC [48] LOG:  background worker "logical replication launcher" (PID 54) exited with exit code 1
 2026-12-28 07:50:36.121 UTC [49] LOG:  shutting down
 2026-12-28 07:50:36.122 UTC [49] LOG:  checkpoint starting: shutdown immediate
 2026-12-28 07:50:36.208 UTC [49] LOG:  checkpoint complete: wrote 934 buffers (5.7%); 0 WAL file(s) added, 0 removed, 0 recycled; write=0.075 s, sync=0.011 s, total=0.087 s; sync files=301, longest=0.009 s, average=0.001 s; distance=4329 kB, estimate=4329 kB; lsn=0/193BDE8, redo lsn=0/193BDE8
 2026-12-28 07:50:36.212 UTC [48] LOG:  database system is shut down
  done
 server stopped
 
 PostgreSQL init process complete; ready for start up.
 
Stop and remove container: d61516afea5c42238efebe70f9cf6658_postgres17_068bfd
##[command]/usr/bin/docker rm --force 5fb9f18f6764403f3cc1601438ed5b0be8fc3cd087bde4dd49483207f179fd97
5fb9f18f6764403f3cc1601438ed5b0be8fc3cd087bde4dd49483207f179fd97
Remove container network: github_network_5e64601f5e8e4c0fa209aa3388edee52
##[command]/usr/bin/docker network rm github_network_5e64601f5e8e4c0fa209aa3388edee52
github_network_5e64601f5e8e4c0fa209aa3388edee52
Cleaning up orphan processes
