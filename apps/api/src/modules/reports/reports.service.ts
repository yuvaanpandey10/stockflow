import { and, asc, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { products } from "../../db/schema/products.js";
import { sales } from "../../db/schema/sales.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";

export type ReportRange = { startDate: string; endDate: string };

const completedSaleCondition = sql<boolean>`not exists (
  select 1
  from ${stockMovements}
  where ${stockMovements.organizationId} = ${sales.organizationId}
    and ${stockMovements.sourceType} = 'sale'
    and ${stockMovements.sourceId} = ${sales.id}
    and ${stockMovements.type} = 'sale_reversal'
)`;

function dateRange({ startDate, endDate }: ReportRange) {
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const endExclusive = new Date(
    new Date(`${endDate}T00:00:00.000Z`).getTime() + 86400000,
  );
  return { start, endExclusive };
}

export async function getShopReport(
  organizationId: string,
  range: ReportRange,
) {
  const { start, endExclusive } = dateRange(range);
  const conditions = and(
    eq(sales.organizationId, organizationId),
    completedSaleCondition,
    gte(sales.createdAt, start),
    lt(sales.createdAt, endExclusive),
  );

  const [summaryRows, dailyRows, lowStockProducts, rows] = await Promise.all([
    db
      .select({
        salesMinor: sql<number>`coalesce(sum(${sales.totalMinor}), 0)::bigint`,
        saleCount: count(),
      })
      .from(sales)
      .where(conditions),
    db
      .select({
        date: sql<string>`to_char(date_trunc('day', ${sales.createdAt} at time zone 'UTC'), 'YYYY-MM-DD')`,
        totalMinor: sql<number>`sum(${sales.totalMinor})::bigint`,
        saleCount: count(),
      })
      .from(sales)
      .where(conditions)
      .groupBy(sql`date_trunc('day', ${sales.createdAt} at time zone 'UTC')`)
      .orderBy(sql`date_trunc('day', ${sales.createdAt} at time zone 'UTC')`),
    db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        onHandQuantity: products.onHandQuantity,
        reorderLevel: products.reorderLevel,
        unit: products.unit,
      })
      .from(products)
      .where(
        and(
          eq(products.organizationId, organizationId),
          eq(products.isActive, true),
          sql`${products.onHandQuantity} <= ${products.reorderLevel}`,
        ),
      )
      .orderBy(asc(products.onHandQuantity), asc(products.name))
      .limit(100),
    db
      .select({
        id: sales.id,
        createdAt: sales.createdAt,
        currencyCode: sales.currencyCode,
        totalMinor: sales.totalMinor,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(sales)
      .innerJoin(users, eq(sales.createdByUserId, users.id))
      .where(conditions)
      .orderBy(desc(sales.createdAt), desc(sales.id)),
  ]);

  const [summary] = summaryRows;

  return {
    range,
    summary: {
      salesMinor: Number(summary?.salesMinor ?? 0),
      saleCount: Number(summary?.saleCount ?? 0),
      averageSaleMinor: summary?.saleCount
        ? Math.round(Number(summary.salesMinor) / Number(summary.saleCount))
        : 0,
    },
    dailySales: dailyRows.map((row) => ({
      date: row.date,
      totalMinor: Number(row.totalMinor),
      saleCount: Number(row.saleCount),
    })),
    lowStockProducts,
    sales: rows,
  };
}

function csvCell(value: string | number | Date | null) {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "");
  if (/^(?:[=+\-@]|\s+[=+\-@]|[\t\r])/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function salesReportCsv(
  rows: Awaited<ReturnType<typeof getShopReport>>["sales"],
) {
  const header = [
    "Sale ID",
    "Date (UTC)",
    "Staff",
    "Currency",
    "Total (minor units)",
  ];
  const lines = rows.map((sale) =>
    [
      sale.id,
      sale.createdAt,
      `${sale.firstName} ${sale.lastName}`,
      sale.currencyCode,
      sale.totalMinor,
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.map(csvCell).join(","), ...lines].join("\r\n");
}
