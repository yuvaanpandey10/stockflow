# StockFlow portfolio walkthrough

This guide describes the reviewer journey through the isolated portfolio demo.
It uses fictional seeded data and does not require access to production systems.

## Demo access

Open the [StockFlow portfolio demo](https://stockflow-demo-web.onrender.com/).
Sign in with the restricted reviewer account credentials supplied separately by
the maintainer. Public registration is disabled in demo mode. Never commit or
publish the password, session cookie, database URL, or other secrets.

The demo runs on free-tier hosting. A sleeping service may take a short time to
respond to the first request.

## Primary journey

1. **Products:** open Products and review the seeded catalogue, product names,
   SKUs, selling prices, and stock quantities.
2. **Inventory:** open Inventory and review current balances and the movement
   history for a product.
3. **Checkout:** create a small sale with a fictional product and quantity.
   Review the total before completing the sale.
4. **Sale confirmation:** open Recent Sales and confirm the new sale is marked
   Completed with the expected product, quantity, and total.
5. **Stock reconciliation:** return to Inventory and confirm the product
   quantity decreased by the sold amount.
6. **Dashboard and reports:** open Overview and Reports to review sales totals,
   recent activity, stock levels, and low-stock indicators.

Do not use real customer information or production data. If you make a test
sale, leave the demo data intact; do not run a reset or delete existing records
as part of this walkthrough.

## Screenshot evidence

Store approved, current screenshots in `docs/assets/portfolio/` and link them
below once the image files have been committed. Screenshots must show only
fictional demo information and must not contain credentials, browser password
managers, session cookies, tokens, personal data, or private account settings.

| Suggested file       | Screen and evidence                                                        |
| -------------------- | -------------------------------------------------------------------------- |
| `products.png`       | Products catalogue with fictional names, SKUs, prices, and stock           |
| `inventory.png`      | Inventory balances and, where useful, stock movement history               |
| `sale-completed.png` | Completed sale with fictional line item, quantity, and total                |
| `overview.png`       | Overview dashboard and sales summary                                        |
| `reports.png`        | Sales/reporting view, if included in the portfolio story                    |

### Evidence status

The primary product → inventory → sale workflow has been exercised in the
demo. The maintainer has captured screenshots during manual verification, but
the image files are not yet present in this repository. Add the reviewed image
files to the folder above and replace this status with links after verifying
that they render on GitHub.

## Walkthrough recording

A video is optional for the portfolio release. The screenshots and this written
guide are sufficient to explain the primary workflow; do not delay the
documentation update solely to produce a recording.

## Reviewer safety

- Share reviewer credentials only through a private channel.
- Keep all demo records fictional.
- Do not expose owner credentials, provider secrets, database connection
  details, or session material.
- Do not describe the demo as production-ready. Production remains gated by the
  backup/restore and other launch requirements in the
  [production hosting plan](PRODUCTION-HOSTING-PLAN.md).
