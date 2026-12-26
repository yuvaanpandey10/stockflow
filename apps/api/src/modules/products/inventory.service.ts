import {
  and,
  count,
  desc,
  eq,
  ilike,
  or,
  sql,
} from "drizzle-orm";
import { db } from "../../db/client.js";
import { products } from "../../db/schema/products.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import type {
  AdjustStockInput,
  ListStockMovementsQuery,
  ReceiveStockInput,
  StockOutInput,
} from "./inventory.schemas.js";

async function recordStockMovement(
  organizationId: string,
  productId: string,
  actorUserId: string,
  quantityDelta: number,
  reason: string,
  type: "adjustment" | "receipt" | "stock_out",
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
          : type === "stock_out"
            ? "There is not enough stock to complete this stock-out."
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

export function issueProductStock(
  organizationId: string,
  productId: string,
  actorUserId: string,
  input: StockOutInput,
) {
  return recordStockMovement(
    organizationId,
    productId,
    actorUserId,
    -input.quantity,
    input.reason,
    "stock_out",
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

export async function listStockMovements(
  organizationId: string,
  query: ListStockMovementsQuery,
) {
  const filters = [eq(stockMovements.organizationId, organizationId)];
  if (query.type) filters.push(eq(stockMovements.type, query.type));
  if (query.search) {
    const term = `%${query.search.replace(/[\\\\%_]/g, "\\\\$&")}%`;
    filters.push(or(ilike(products.name, term), ilike(products.sku, term))!);
  }
  const where = and(...filters);
  const offset = (query.page - 1) * query.pageSize;

  const [rows, totalRows] = await Promise.all([
    db
      .select({
        id: stockMovements.id,
        productId: stockMovements.productId,
        productName: products.name,
        sku: products.sku,
        unit: products.unit,
        type: stockMovements.type,
        quantityDelta: stockMovements.quantityDelta,
        quantityAfter: stockMovements.quantityAfter,
        reason: stockMovements.reason,
        createdAt: stockMovements.createdAt,
        actorFirstName: users.firstName,
        actorLastName: users.lastName,
      })
      .from(stockMovements)
      .innerJoin(
        products,
        and(
          eq(products.id, stockMovements.productId),
          eq(products.organizationId, stockMovements.organizationId),
        ),
      )
      .innerJoin(users, eq(stockMovements.actorUserId, users.id))
      .where(where)
      .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
      .limit(query.pageSize)
      .offset(offset),
    db
      .select({ total: count() })
      .from(stockMovements)
      .innerJoin(
        products,
        and(
          eq(products.id, stockMovements.productId),
          eq(products.organizationId, stockMovements.organizationId),
        ),
      )
      .where(where),
  ]);

  const total = totalRows[0]?.total ?? 0;
  return {
    movements: rows,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}
