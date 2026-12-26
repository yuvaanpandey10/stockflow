# Demo data maintenance

The hosted portfolio demo uses fictional Northstar Supply Demo data in an
isolated database named `stockflow_demo`. Never copy production records, real
customer information, or personal credentials into this environment.

## Safe additive reseed

The API seed script is intentionally additive and idempotent for its predefined
records. It creates missing demo categories, products, opening-stock movements,
and two predefined sales. It does not overwrite existing products, replenish
stock on products that already exist, or delete user-created demo activity. Its
predefined sales use stable idempotency keys, so rerunning the script does not
duplicate those sales. A rerun is therefore **not a reset** and does not return
inventory to its original quantities.

Only an authorized operator should run the seed against the isolated demo
database:

1. Confirm the target is the dedicated demo database, not production, staging
   shared with another workload, or a developer database. Independently verify
   both the database name and hostname.
2. Load the following values from the approved secret manager into the
   protected job environment. Never put values in source control, command-line
   arguments, screenshots, shell history, or logs:
   - `DATABASE_URL`: connection URL for the isolated demo database.
   - `DEMO_SEED_DATABASE_HOST`: expected database hostname; must exactly match
     the hostname in `DATABASE_URL`.
   - `DEMO_SEED_DATABASE_NAME=stockflow_demo`.
   - `DEMO_SEED_CONFIRMATION=SEED_ONLY_IN_ISOLATED_STOCKFLOW_DEMO`.
   - `DEMO_ACCOUNT_EMAIL` and `DEMO_ACCOUNT_PASSWORD`: the fictional reviewer
     account; the password must be 16–128 characters.
   - Optional display settings: `DEMO_ACCOUNT_FIRST_NAME`,
     `DEMO_ACCOUNT_LAST_NAME`, `DEMO_ORGANIZATION_NAME`, and
     `DEMO_ORGANIZATION_SLUG`.
3. Run from the repository root in the approved, protected maintenance
   environment with `NODE_ENV=production`:

   ```sh
   pnpm --filter @stockflow/api seed:demo
   ```

4. The script checks the confirmation phrase, exact database name, expected
   hostname, and production runtime mode before connecting. It runs the
   committed API migrations before its additive seed transaction. Review
   migration changes separately before running this command; do not use it as a
   substitute for a reviewed release migration.
5. Confirm the seed reports success, then verify the demo account can sign in
   and the dashboard, products, inventory, and sales pages load. Reconcile each
   product's current stock against its stock-movement history and confirm sales
   totals against the sales report.

If any target check fails, stop. Do not weaken or bypass the guard. Do not paste
a database URL or secret into an issue or chat to troubleshoot it.

## Reset policy

There is deliberately **no destructive demo reset command or SQL recipe** in
this repository. Do not use `TRUNCATE`, broad `DELETE`, database recreation,
`db:push`, or a restore over the current demo database to reset portfolio
data. These actions could erase reviewer activity and evidence. Preserve the
existing fictional demo records. If a clean demo is ever required, first obtain
explicit maintainer approval and design a separately isolated replacement
database with a reviewed, recoverable migration/cutover plan; do not repurpose
the current demo database.

## Verified demo snapshot (2026-12-26)

A read-only reconciliation of the isolated demo database and browser walkthrough
confirmed:

- 3 categories and 4 active products.
- Current stock: Citrus Green Tea 100g — 17; Everyday Notebook A5 — 37;
  Northstar House Coffee 500g — 22; Stoneware Mug 350ml — 15.
- Every product's current stock equals the net total of its stock movements;
  all four products are above their reorder levels.
- 5 completed sales total USD 73.41, matching the dashboard sales report.
- A reviewer checkout for one Everyday Notebook A5 at USD 5.49 appears in
  Recent Sales and reduced its stock from 38 to 37.

This is a point-in-time verification record, not a promise that future demo
activity will preserve these counts or balances. No production data was used,
and the verification did not modify or delete database records.
