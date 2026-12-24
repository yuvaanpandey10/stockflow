# Dashboard and report query-plan review

**Status:** Measurement procedure; no performance result is claimed by this document.

This procedure supports the Phase 6 roadmap item, “Review and optimize measured slow queries.” Run it only against a disposable local PostgreSQL database or an isolated CI/test database populated with synthetic data. Do not run benchmark fixtures or experimental index changes against production.

## Why measure first

The dashboard and report services issue several organization-scoped aggregate and listing queries. The current schema includes:

- `sales_organization_created_idx` on `(organization_id, created_at, id)`.
- `stock_movements_source_idx` on `(organization_id, source_type, source_id)`, used by the completed-sale anti-join.
- `products_organization_active_name_idx` on `(organization_id, is_active, name, id)`.

These indexes are plausible matches for the current predicates, but their presence does not establish that plans are efficient at realistic tenant sizes. Do not add or change indexes based on schema inspection alone.

## 1. Prepare an isolated representative dataset

Use synthetic records only. Include multiple organizations with uneven sizes (one large tenant and several small tenants), active and archived products, a realistic distribution of low-stock products, sales across multiple dates, and stock movements including sale reversals.

Capture the fixture row counts by organization for:

- products (including active/archived split);
- sales (including cancelled/reversed sales);
- stock movements (including sale reversals).

Use at least a small, medium, and large fixture so plan changes can be compared as cardinality grows. Keep the fixture generator deterministic (fixed seed and documented parameters) so repeated runs are comparable. Ensure the large tenant is large enough that sequential scans and index scans can be meaningfully compared; do not assume a tiny CI fixture represents production scale.

After loading fixtures, refresh planner statistics:

```sql
ANALYZE products;
ANALYZE sales;
ANALYZE stock_movements;
ANALYZE users;
```

## 2. Capture plans

Replace the UUID and timestamp literals below with values from the synthetic fixture. Run each query with the same tenant and date range at each fixture size.

Use `EXPLAIN (ANALYZE, BUFFERS, SETTINGS, FORMAT JSON)` for actual execution plans. These are read-only SELECT statements; execute them in a read-only transaction:

```sql
BEGIN READ ONLY;

-- Dashboard: active product count and low-stock count.
EXPLAIN (ANALYZE, BUFFERS, SETTINGS, FORMAT JSON)
SELECT
  count(*) AS product_count,
  count(*) FILTER (
    WHERE on_hand_quantity <= reorder_level
  )::int AS low_stock_count
FROM products
WHERE organization_id = '<organization-uuid>'
  AND is_active = true;

-- Dashboard/report: completed sales aggregate for a date range.
EXPLAIN (ANALYZE, BUFFERS, SETTINGS, FORMAT JSON)
SELECT
  coalesce(sum(s.total_minor), 0)::bigint AS sales_minor,
  count(*) AS sale_count
FROM sales AS s
WHERE s.organization_id = '<organization-uuid>'
  AND s.created_at >= timestamptz '2026-01-01 00:00:00+00'
  AND s.created_at < timestamptz '2026-02-01 00:00:00+00'
  AND NOT EXISTS (
    SELECT 1
    FROM stock_movements AS sm
    WHERE sm.organization_id = s.organization_id
      AND sm.source_type = 'sale'
      AND sm.source_id = s.id
      AND sm.type = 'sale_reversal'
  );

-- Dashboard: seven-day daily sales trend (use the matching fixture dates).
EXPLAIN (ANALYZE, BUFFERS, SETTINGS, FORMAT JSON)
SELECT
  date_trunc('day', s.created_at AT TIME ZONE 'UTC') AS day_utc,
  sum(s.total_minor)::bigint AS total_minor,
  count(*) AS sale_count
FROM sales AS s
WHERE s.organization_id = '<organization-uuid>'
  AND s.created_at >= timestamptz '2026-01-25 00:00:00+00'
  AND s.created_at < timestamptz '2026-02-01 00:00:00+00'
  AND NOT EXISTS (
    SELECT 1
    FROM stock_movements AS sm
    WHERE sm.organization_id = s.organization_id
      AND sm.source_type = 'sale'
      AND sm.source_id = s.id
      AND sm.type = 'sale_reversal'
  )
GROUP BY date_trunc('day', s.created_at AT TIME ZONE 'UTC')
ORDER BY day_utc;

-- Dashboard: five most recent completed sales.
EXPLAIN (ANALYZE, BUFFERS, SETTINGS, FORMAT JSON)
SELECT
  s.id, s.total_minor, s.currency_code, s.created_at,
  u.first_name, u.last_name
FROM sales AS s
JOIN users AS u ON u.id = s.created_by_user_id
WHERE s.organization_id = '<organization-uuid>'
  AND NOT EXISTS (
    SELECT 1
    FROM stock_movements AS sm
    WHERE sm.organization_id = s.organization_id
      AND sm.source_type = 'sale'
      AND sm.source_id = s.id
      AND sm.type = 'sale_reversal'
  )
ORDER BY s.created_at DESC, s.id DESC
LIMIT 5;

-- Reports: low-stock active products.
EXPLAIN (ANALYZE, BUFFERS, SETTINGS, FORMAT JSON)
SELECT id, name, sku, on_hand_quantity, reorder_level, unit
FROM products
WHERE organization_id = '<organization-uuid>'
  AND is_active = true
  AND on_hand_quantity <= reorder_level
ORDER BY on_hand_quantity ASC, name ASC
LIMIT 100;

ROLLBACK;
```

The sales-list query in reports uses the same organization/date/reversal predicates as the aggregate, joins the creator, and sorts by `created_at DESC, id DESC` without a limit. Capture that plan too when reviewing report exports or large date ranges.

## 3. Record comparable evidence

For each query and fixture size, record:

Record these fields for every query and fixture size:

- **Dataset:** Fixture version, organization, row counts, and date range.
- **Plan:** Node types, chosen indexes, estimated vs actual rows, and loops.
- **I/O:** Shared hit/read blocks and any temporary read/write blocks.
- **Time:** Planning time and execution time.
- **Environment:** PostgreSQL version, settings, CPU/RAM, and whether the run was warm or cold.

Run each query several times after statistics are current. Report the median execution time and retain the JSON plans. Compare estimates with actual rows, buffer reads with hits, and the plan shape across tenant sizes. A sequential scan is not automatically a defect; it may be optimal for small tables or broad date ranges.

## 4. Optimization acceptance criteria

Only propose an index or query rewrite when the captured plans show a repeatable bottleneck at representative cardinality. For each proposed change:

1. State the specific slow query and the plan evidence that identifies its bottleneck.
2. Explain write/storage cost and tenant-isolation implications.
3. Add the migration and update schema definitions together.
4. Re-run the same fixture and query set before and after the change.
5. Compare median latency and buffer usage; verify result equality and existing integration tests.
6. Keep the change only if it improves the measured workload without materially regressing other representative query shapes.

Do not use a hard latency threshold from a developer laptop as a production SLO. Do not mark the Phase 6 roadmap item complete until the measurements, environment, and before/after evidence are recorded.

## Current evidence status

No representative-data query plans or benchmark timings have been captured as part of this review yet. Therefore, no index change is justified and the Phase 6 roadmap checkbox remains open. This document establishes a repeatable, non-production measurement procedure; it is not a performance result.
