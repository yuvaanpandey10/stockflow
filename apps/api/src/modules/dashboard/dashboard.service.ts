import { and, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { organizations } from "../../db/schema/organizations.js";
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

export async function getDashboardSummary(
  organizationId: string,
  now = new Date(),
) {
  const [organization] = await db
    .select({
      currencyCode: organizations.currencyCode,
      timezone: organizations.timezone,
    })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);

  if (!organization) throw new Error("Active shop was not found.");

  const [clock] = await db
    .select({
      todayStart: sql<Date>`date_trunc(
        'day',
        ${now.toISOString()}::timestamptz at time zone ${organizations.timezone}
      ) at time zone ${organizations.timezone}`.mapWith(
        (value) => new Date(String(value)),
      ),
      tomorrowStart: sql<Date>`(
        date_trunc(
          'day',
          ${now.toISOString()}::timestamptz at time zone ${organizations.timezone}
        ) + interval '1 day'
      ) at time zone ${organizations.timezone}`.mapWith((value) => new Date(String(value))),
      trendStart: sql<Date>`(
        date_trunc(
          'day',
          ${now.toISOString()}::timestamptz at time zone ${organizations.timezone}
        ) - interval '6 days'
      ) at time zone ${organizations.timezone}`.mapWith((value) => new Date(String(value))),
      todayDate: sql<string>`to_char(
        ${now.toISOString()}::timestamptz at time zone ${organizations.timezone},
        'YYYY-MM-DD'
      )`,
    })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);

  if (!clock) throw new Error("Could not determine the shop's local date.");

  const todayStart = clock.todayStart;
  const tomorrowStart = clock.tomorrowStart;
  const trendStart = clock.trendStart;

  const [
    productSummaryRows,
    todaySummaryRows,
    trendRows,
    recentSales,
    stockValueRows,
    lowStockProducts,
    recentActivity,
  ] = await Promise.all([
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
            date_trunc(
              'day',
              ${sales.createdAt} at time zone ${organization.timezone}
            ),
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
      .groupBy(
        sql`date_trunc(
          'day',
          ${sales.createdAt} at time zone ${organization.timezone}
        )`,
      )
      .orderBy(
        sql`date_trunc(
          'day',
          ${sales.createdAt} at time zone ${organization.timezone}
        )`,
      ),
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
    db
      .select({
        stockValueMinor: sql<number>`
          coalesce(
            sum(${products.costPriceMinor} * ${products.onHandQuantity})
              filter (where ${products.costPriceMinor} is not null),
            0
          )::bigint
        `,
        productsWithoutCost: sql<number>`
          count(*) filter (
            where ${products.costPriceMinor} is null
              and ${products.onHandQuantity} > 0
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
      .orderBy(
        sql`${products.onHandQuantity} asc`,
        sql`${products.reorderLevel} desc`,
        products.name,
      )
      .limit(6),
    db
      .select({
        id: stockMovements.id,
        type: stockMovements.type,
        quantityDelta: stockMovements.quantityDelta,
        quantityAfter: stockMovements.quantityAfter,
        reason: stockMovements.reason,
        createdAt: stockMovements.createdAt,
        productName: products.name,
        productUnit: products.unit,
        actorFirstName: users.firstName,
        actorLastName: users.lastName,
      })
      .from(stockMovements)
      .innerJoin(
        products,
        and(
          eq(stockMovements.organizationId, products.organizationId),
          eq(stockMovements.productId, products.id),
        ),
      )
      .innerJoin(users, eq(stockMovements.actorUserId, users.id))
      .where(eq(stockMovements.organizationId, organizationId))
      .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
      .limit(8),
  ]);

  const [productSummary] = productSummaryRows;
  const [todaySummary] = todaySummaryRows;
  const [stockValue] = stockValueRows;

  const trendByDate = new Map(trendRows.map((row) => [row.date, row]));
  const todayUtc = new Date(`${clock.todayDate}T00:00:00.000Z`);
  const salesTrend = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(todayUtc.getTime() - (6 - index) * 86400000);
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
      stockValueMinor: Number(stockValue?.stockValueMinor ?? 0),
      productsWithoutCost: Number(stockValue?.productsWithoutCost ?? 0),
    },
    salesTrend,
    recentSales,
    lowStockProducts,
    recentActivity,
    currencyCode: organization.currencyCode,
    timezone: organization.timezone,
    range: {
      start: trendStart.toISOString(),
      end: tomorrowStart.toISOString(),
    },
  };
}
