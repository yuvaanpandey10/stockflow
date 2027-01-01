# StockFlow HTTP API reference

- **Base URL (local):** `http://localhost:4000`
- **API prefix:** `/api/v1`
- **Format:** JSON request/response bodies unless noted otherwise
- **Authentication:** server-side session cookie
- **Status:** describes the routes currently implemented in `apps/api/src`; it is not a generated OpenAPI specification.

## Request conventions

### Authentication and application sessions

Firebase Authentication is the public credential provider for email/password sign-up, sign-in, email verification, and password recovery. The web client obtains a Firebase ID token and exchanges it with the API:

| Method | Path                              | Authentication    | Description                                                                       |
| ------ | --------------------------------- | ----------------- | --------------------------------------------------------------------------------- |
| POST   | `/api/v1/firebase-auth/session`   | Firebase ID token | Verifies the token with Firebase Admin and issues a StockFlow application session |
| GET    | `/api/v1/auth/me`                 | StockFlow session | Returns the current application user                                              |
| POST   | `/api/v1/auth/logout`             | Session optional  | Revokes the current session and clears the cookie                                 |
| POST   | `/api/v1/auth/invitations/accept` | StockFlow session | Accepts a valid invitation addressed to the authenticated, verified email         |

The session cookie is HttpOnly and is not available to browser JavaScript. Local HTTP development uses `stockflow_session`; production uses `__Host-stockflow_session` with Secure and host-only attributes. The production cookie uses the cross-site policy required by the currently separate web/API origins.

The API stores only a hash of its random session token. Firebase remains responsible for credential verification and email verification; the API session is used for StockFlow authorization. Legacy password/token endpoints under `/api/v1/auth` are compatibility handlers and are not the supported public sign-in or recovery flow. Use the Firebase web screens for those operations.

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
| GET    | `/api/v1/auth/me`                     | Session              | `200`; returns the current user                                                     |
| POST   | `/api/v1/auth/logout`                 | Session optional     | `200`; revokes the current session when present and clears the cookie               |
| POST   | `/api/v1/auth/password-reset/request` | Public, rate-limited | `200`; sends a reset link when the account exists, with an account-neutral response |
| POST   | `/api/v1/auth/password-reset/confirm` | Public, rate-limited | `200`; consumes a single-use token, changes the password, and revokes all sessions  |
| POST   | `/api/v1/auth/invitations/accept`     | Verified session     | `200`; consumes a single-use shop invitation for the signed-in email address        |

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

| Method | Path                    | Authentication   | Description                                              |
| ------ | ----------------------- | ---------------- | -------------------------------------------------------- |
| GET    | `/api/v1/organizations` | Session          | Lists organizations where the user has membership        |
| POST   | `/api/v1/organizations` | Verified session | Creates an organization and its initial owner membership |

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

### Shop settings and team access

All `/api/v1/organizations/current/*` endpoints require a session and the active shop's `X-Organization-Id` header. Active members can read shop settings and members. Only owners can change shop settings or manage team membership and invitations.

| Method | Path                                                             | Role           | Description                                                           |
| ------ | ---------------------------------------------------------------- | -------------- | --------------------------------------------------------------------- |
| GET    | `/api/v1/organizations/current`                                  | Owner or staff | Reads the complete business profile and shop preferences              |
| PATCH  | `/api/v1/organizations/current`                                  | Owner          | Updates business identity, contact/address, tax and document defaults |
| POST   | `/api/v1/organizations/current/logo-upload`                      | Owner          | Returns a short-lived, content-type-bound Cloudflare R2 upload URL    |
| GET    | `/api/v1/organizations/current/members`                          | Owner or staff | Lists current shop members                                            |
| POST   | `/api/v1/organizations/current/invitations`                      | Owner          | Sends a staff invitation email                                        |
| GET    | `/api/v1/organizations/current/invitations`                      | Owner          | Lists unexpired pending invitations                                   |
| POST   | `/api/v1/organizations/current/invitations/:invitationId/resend` | Owner          | Rotates the token and resends                                         |
| DELETE | `/api/v1/organizations/current/invitations/:invitationId`        | Owner          | Revokes a pending invitation                                          |
| PATCH  | `/api/v1/organizations/current/members/:memberId`                | Owner          | Changes an active member's role                                       |
| DELETE | `/api/v1/organizations/current/members/:memberId`                | Owner          | Suspends a member's shop access                                       |

Invitation creation accepts `{ "email": "staff@example.com" }`. Invitations are always issued with the staff role, expire after seven days, and store only a SHA-256 token hash. The emailed link is single-use. The recipient must create or sign in to a StockFlow account with the exact invited email address and verify that address before accepting. Acceptance creates or reactivates the shop membership. Owners can promote a member after acceptance using the existing role-management endpoint. A recipient cannot accept an invitation addressed to another email account.

Shop settings update accepts the required `name`, `currencyCode`, and `timezone` fields plus:

- Business identity/contact: `businessEmail`, `businessPhone`, `website`, and `logoUrl`.
- Address: `addressLine1`, `addressLine2`, `city`, `region`, `postalCode`, and two-letter ISO `countryCode`.
- Tax profile: `taxRegistrationNumber`, `taxRateBasisPoints` (0–10000; 100 basis points = 1%), and `taxInclusive`.
- Document defaults: `invoicePrefix`, `receiptFooter`, and `invoiceFooter`.

Optional text fields accept empty strings, which are stored as null. Website and logo values must be valid URLs. Owners can upload PNG, JPEG, or WebP logos up to 5 MB through `POST /api/v1/organizations/current/logo-upload`; the endpoint returns a 10-minute presigned R2 PUT URL and the public URL to save in `logoUrl`. Configure `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, and `R2_PUBLIC_BASE_URL` on the API. Configure bucket CORS to allow `PUT` from the frontend origin with the `Content-Type` header. Tax settings are applied server-side to new checkouts and snapshotted on each sale; existing sales are not recalculated. Exclusive tax is added to the subtotal; inclusive tax is extracted from the entered gross amount. Printable invoices use the saved logo, business address/contact details, invoice prefix, tax registration number, tax breakdown, and invoice footer (falling back to the receipt footer).

### Shop and account deletion

| Method | Path                                    | Role                    | Description                                                                                                        |
| ------ | --------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
| DELETE | `/api/v1/organizations/:organizationId` | Active shop owner       | Permanently deletes one shop and its shop-scoped inventory, sales, movements, memberships, and pending invitations |
| DELETE | `/api/v1/profile`                       | Signed-in account owner | Deletes the account after password and `DELETE` confirmation                                                       |

Shop deletion requires `{ "shopName": "Exact shop name", "confirmation": "DELETE" }`. The signed-in user must be an active owner of that shop. It does not delete the user's StockFlow account or their other shops. After deleting a shop, the web app returns to the dashboard; if no shops remain, the dashboard displays a non-blocking setup notification with a **Create your shop** action. It does not automatically open the shop creation form.

Account deletion requires `{ "password": "current password", "confirmation": "DELETE" }`. Users must first delete or transfer every shop they own. When the account has authored stock or sales history, the personal account fields are anonymized and memberships suspended so retained business records remain referentially valid; otherwise the user and memberships are deleted. Active sessions and password-reset/email-verification tokens are revoked or removed. Account deletion is available subject to the ownership and retained-history safeguards described above.

Users can register and sign in without creating a shop. The dashboard and account settings remain accessible until the user explicitly chooses **Create your shop**. The onboarding route is an opt-in action, not a required post-registration step.

### Email verification and deletion

- `POST /api/v1/auth/verify-email` — public and rate-limited; accepts a single-use verification token that expires after 24 hours.
- `POST /api/v1/auth/verify-email/resend` — public and rate-limited; accepts an email address and returns an account-neutral response.
- `DELETE /api/v1/organizations/:organizationId` — active shop owners only; permanently deletes the shop, its products, categories, stock movements, sales, sale items, and memberships. The request must include the exact shop name and `"confirmation": "DELETE"`.
- `DELETE /api/v1/profile` — requires a session, current password, and `"confirmation": "DELETE"`. Accounts without retained business activity are physically deleted; accounts referenced by sales or stock history are disabled and anonymized to preserve those records. Sessions are revoked and outstanding authentication tokens are removed. Owners must delete or transfer all owned shops first.

Verification request body:

```json
{
  "token": "64-character-hex-token"
}
```

Shop deletion request body:

```json
{
  "shopName": "My Shop",
  "confirmation": "DELETE"
}
```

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

The Sales & checkout page generates a printable invoice from the server-returned sale and immutable item/price/tax snapshots. It includes shop branding and contact details, the configured invoice prefix, issue timestamp, recorded-by user, line quantities and prices, subtotal, tax, total, and payment/cancellation status. Use **Print invoice** and choose the browser's **Save as PDF** destination to keep a PDF copy. The server calculates tax from the active shop settings; no client-supplied prices or tax amounts are accepted. Existing sales retain the tax configuration captured at checkout.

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

This reference covers the routes currently mounted by `apps/api/src/app.ts`. It is not a promise of endpoints that are only described in product or architecture plans. The current API includes owner-managed member invitations and existing member management. Password reset and email verification routes are implemented. An OpenAPI document and generated client types have not yet been added.
