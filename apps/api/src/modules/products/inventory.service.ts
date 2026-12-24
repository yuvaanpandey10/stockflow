import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { products } from "../../db/schema/products.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import type {
  AdjustStockInput,
  ReceiveStockInput,
} from "./inventory.schemas.js";

async function recordStockMovement(
  organizationId: string,
  productId: string,
  actorUserId: string,
  quantityDelta: number,
  reason: string,
  type: "adjustment" | "receipt",
) {
  return db.transaction(async (tx) => {
    const [product] = await tx
      .update(products)
      .set({
        onHandQuantity: sql`${products.onHandQuantity} + ${quantityDelta}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(products.id, productId),
          eq(products.organizationId, organizationId),
          eq(products.isActive, true),
          quantityDelta > 0
            ? sql`${products.onHandQuantity} <= ${2_147_483_647 - quantityDelta}`
            : sql`${products.onHandQuantity} >= ${-quantityDelta}`,
        ),
      )
      .returning({
        id: products.id,
        name: products.name,
        onHandQuantity: products.onHandQuantity,
        reorderLevel: products.reorderLevel,
      });

    if (!product) {
      const [existing] = await tx
        .select({ id: products.id })
        .from(products)
        .where(
          and(
            eq(products.id, productId),
            eq(products.organizationId, organizationId),
            eq(products.isActive, true),
          ),
        )
        .limit(1);

      if (!existing) {
        throw new AppError("Product not found in this shop.", 404);
      }
      throw new AppError(
        type === "receipt"
          ? "This receipt would exceed the supported stock quantity."
          : "This adjustment would make stock negative or exceed the supported quantity.",
        409,
      );
    }

    const [movement] = await tx
      .insert(stockMovements)
      .values({
        organizationId,
        productId,
        actorUserId,
        type,
        quantityDelta,
        quantityAfter: product.onHandQuantity,
        reason,
      })
      .returning({
        id: stockMovements.id,
        type: stockMovements.type,
        quantityDelta: stockMovements.quantityDelta,
        quantityAfter: stockMovements.quantityAfter,
        reason: stockMovements.reason,
        createdAt: stockMovements.createdAt,
      });

    return { product, movement };
  });
}

export function adjustProductStock(
  organizationId: string,
  productId: string,
  actorUserId: string,
  input: AdjustStockInput,
) {
  return recordStockMovement(
    organizationId,
    productId,
    actorUserId,
    input.quantityDelta,
    input.reason,
    "adjustment",
  );
}

export function receiveProductStock(
  organizationId: string,
  productId: string,
  actorUserId: string,
  input: ReceiveStockInput,
) {
  return recordStockMovement(
    organizationId,
    productId,
    actorUserId,
    input.quantity,
    input.reason,
    "receipt",
  );
}

export async function listProductMovements(
  organizationId: string,
  productId: string,
) {
  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(
      and(
        eq(products.id, productId),
        eq(products.organizationId, organizationId),
        eq(products.isActive, true),
      ),
    )
    .limit(1);

  if (!product) throw new AppError("Product not found in this shop.", 404);

  return db
    .select({
      id: stockMovements.id,
      type: stockMovements.type,
      quantityDelta: stockMovements.quantityDelta,
      quantityAfter: stockMovements.quantityAfter,
      reason: stockMovements.reason,
      createdAt: stockMovements.createdAt,
      actorFirstName: users.firstName,
      actorLastName: users.lastName,
    })
    .from(stockMovements)
    .innerJoin(users, eq(stockMovements.actorUserId, users.id))
    .where(
      and(
        eq(stockMovements.organizationId, organizationId),
        eq(stockMovements.productId, productId),
      ),
    )
    .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
    .limit(100);
}
