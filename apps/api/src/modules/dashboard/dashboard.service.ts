import { and, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { products } from "../../db/schema/products.js";
import { sales } from "../../db/schema/sales.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";

const completedSaleCondition = sql<boolean>`not exists (
  select 1
  from ${stockMovements}
  where ${stockMovements.organizationId} = ${sales.organizationId}
    and ${stockMovements.sourceType} = 'sale'
    and ${stockMovements.sourceId} = ${sales.id}
    and ${stockMovements.type} = 'sale_reversal'
)`;

function utcDayStart(date: Date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export async function getDashboardSummary(
  organizationId: string,
  now = new Date(),
) {
  const todayStart = utcDayStart(now);
  const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const trendStart = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);

  const [productSummaryRows, todaySummaryRows, trendRows, recentSales] =
    await Promise.all([
      db
        .select({
          productCount: count(),
          lowStockCount: sql<number>`
            count(*) filter (
              where ${products.onHandQuantity} <= ${products.reorderLevel}
            )::int
          `,
        })
        .from(products)
        .where(
          and(
            eq(products.organizationId, organizationId),
            eq(products.isActive, true),
          ),
        ),
      db
        .select({
          todaySalesMinor: sql<number>`
            coalesce(sum(${sales.totalMinor}), 0)::bigint
          `,
          todaySaleCount: count(),
        })
        .from(sales)
        .where(
          and(
            eq(sales.organizationId, organizationId),
            completedSaleCondition,
            gte(sales.createdAt, todayStart),
            lt(sales.createdAt, tomorrowStart),
          ),
        ),
      db
        .select({
          date: sql<string>`
            to_char(
              date_trunc('day', ${sales.createdAt} at time zone 'UTC'),
              'YYYY-MM-DD'
            )
          `,
          totalMinor: sql<number>`sum(${sales.totalMinor})::bigint`,
          saleCount: count(),
        })
        .from(sales)
        .where(
          and(
            eq(sales.organizationId, organizationId),
            completedSaleCondition,
            gte(sales.createdAt, trendStart),
            lt(sales.createdAt, tomorrowStart),
          ),
        )
        .groupBy(sql`date_trunc('day', ${sales.createdAt} at time zone 'UTC')`)
        .orderBy(sql`date_trunc('day', ${sales.createdAt} at time zone 'UTC')`),
      db
        .select({
          id: sales.id,
          totalMinor: sales.totalMinor,
          currencyCode: sales.currencyCode,
          createdAt: sales.createdAt,
          createdByFirstName: users.firstName,
          createdByLastName: users.lastName,
        })
        .from(sales)
        .innerJoin(users, eq(sales.createdByUserId, users.id))
        .where(
          and(eq(sales.organizationId, organizationId), completedSaleCondition),
        )
        .orderBy(desc(sales.createdAt), desc(sales.id))
        .limit(5),
    ]);

  const [productSummary] = productSummaryRows;
  const [todaySummary] = todaySummaryRows;

  const trendByDate = new Map(trendRows.map((row) => [row.date, row]));
  const salesTrend = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(trendStart.getTime() + index * 24 * 60 * 60 * 1000);
    const date = day.toISOString().slice(0, 10);
    const row = trendByDate.get(date);
    return {
      date,
      totalMinor: Number(row?.totalMinor ?? 0),
      saleCount: Number(row?.saleCount ?? 0),
    };
  });

  return {
    summary: {
      productCount: Number(productSummary?.productCount ?? 0),
      lowStockCount: Number(productSummary?.lowStockCount ?? 0),
      todaySalesMinor: Number(todaySummary?.todaySalesMinor ?? 0),
      todaySaleCount: Number(todaySummary?.todaySaleCount ?? 0),
    },
    salesTrend,
    recentSales,
    currencyCode: recentSales[0]?.currencyCode ?? null,
    range: {
      start: trendStart.toISOString(),
      end: tomorrowStart.toISOString(),
    },
  };
}
