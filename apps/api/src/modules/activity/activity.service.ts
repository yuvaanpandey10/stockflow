import { desc, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { products } from "../../db/schema/products.js";
import { sales } from "../../db/schema/sales.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";

export type ActivityItem = {
  id: string;
  kind: "sale" | "inventory";
  action: string;
  description: string;
  actor: string;
  createdAt: Date;
  amountMinor?: number;
  currencyCode?: string;
};

export async function listOrganizationActivity(organizationId: string) {
  const [movements, recentSales] = await Promise.all([
    db
      .select({
        id: stockMovements.id,
        type: stockMovements.type,
        quantityDelta: stockMovements.quantityDelta,
        reason: stockMovements.reason,
        createdAt: stockMovements.createdAt,
        productName: products.name,
        unit: products.unit,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id))
      .innerJoin(users, eq(stockMovements.actorUserId, users.id))
      .where(eq(stockMovements.organizationId, organizationId))
      .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
      .limit(100),
    db
      .select({
        id: sales.id,
        totalMinor: sales.totalMinor,
        currencyCode: sales.currencyCode,
        createdAt: sales.createdAt,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(sales)
      .innerJoin(users, eq(sales.createdByUserId, users.id))
      .where(eq(sales.organizationId, organizationId))
      .orderBy(desc(sales.createdAt), desc(sales.id))
      .limit(100),
  ]);

  const movementItems: ActivityItem[] = movements.map((item) => {
    const action: Record<string, string> = {
      opening_balance: "Opening stock recorded",
      receipt: "Stock received",
      stock_out: "Stock issued",
      sale: "Stock reduced by sale",
      adjustment: "Stock adjusted",
      sale_reversal: "Sale stock restored",
    };
    const delta =
      item.quantityDelta > 0
        ? `+${item.quantityDelta}`
        : String(item.quantityDelta);
    return {
      id: `movement-${item.id}`,
      kind: "inventory",
      action: action[item.type] ?? "Inventory changed",
      description: `${item.productName} · ${delta} ${item.unit}${item.reason ? ` · ${item.reason}` : ""}`,
      actor: `${item.firstName} ${item.lastName}`.trim(),
      createdAt: item.createdAt,
    };
  });

  const saleItems: ActivityItem[] = recentSales.map((item) => ({
    id: `sale-${item.id}`,
    kind: "sale",
    action: "Sale completed",
    description: "A checkout was recorded",
    actor: `${item.firstName} ${item.lastName}`.trim(),
    createdAt: item.createdAt,
    amountMinor: item.totalMinor,
    currencyCode: item.currencyCode,
  }));

  return [...movementItems, ...saleItems]
    .sort(
      (a, b) =>
        b.createdAt.getTime() - a.createdAt.getTime() ||
        b.id.localeCompare(a.id),
    )
    .slice(0, 100);
}
