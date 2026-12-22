import { and, asc, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { products } from "../../db/schema/products.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { AppError } from "../../utils/app-error.js";
import type {
  CreateProductInput,
  UpdateProductInput,
} from "./product.schemas.js";

function isSkuConflict(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as {
    code?: string;
    constraint_name?: string;
    constraint?: string;
    cause?: unknown;
  };

  if (
    candidate.code === "23505" &&
    (candidate.constraint_name === "products_organization_sku_uidx" ||
      candidate.constraint === "products_organization_sku_uidx")
  ) {
    return true;
  }

  return candidate.cause !== undefined && isSkuConflict(candidate.cause);
}

export async function listProducts(organizationId: string) {
  return db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      description: products.description,
      sellingPriceMinor: products.sellingPriceMinor,
      costPriceMinor: products.costPriceMinor,
      unit: products.unit,
      onHandQuantity: products.onHandQuantity,
      reorderLevel: products.reorderLevel,
      isActive: products.isActive,
      createdAt: products.createdAt,
    })
    .from(products)
    .where(
      and(
        eq(products.organizationId, organizationId),
        eq(products.isActive, true),
      ),
    )
    .orderBy(asc(products.name), asc(products.id));
}

export async function createProduct(
  organizationId: string,
  actorUserId: string,
  input: CreateProductInput,
) {
  try {
    return await db.transaction(async (tx) => {
      const [product] = await tx
        .insert(products)
        .values({
          organizationId,
          name: input.name,
          sku: input.sku,
          description: input.description,
          sellingPriceMinor: input.sellingPriceMinor,
          costPriceMinor: input.costPriceMinor ?? null,
          unit: input.unit,
          onHandQuantity: input.openingQuantity,
          reorderLevel: input.reorderLevel,
        })
        .returning({
          id: products.id,
          name: products.name,
          sku: products.sku,
          description: products.description,
          sellingPriceMinor: products.sellingPriceMinor,
          costPriceMinor: products.costPriceMinor,
          unit: products.unit,
          onHandQuantity: products.onHandQuantity,
          reorderLevel: products.reorderLevel,
          isActive: products.isActive,
          createdAt: products.createdAt,
        });

      if (!product) throw new Error("Product insert did not return a row.");

      if (input.openingQuantity > 0) {
        await tx.insert(stockMovements).values({
          organizationId,
          productId: product.id,
          actorUserId,
          type: "opening_balance",
          quantityDelta: input.openingQuantity,
          quantityAfter: input.openingQuantity,
          reason: "Opening stock when product was created",
        });
      }

      return product;
    });
  } catch (error) {
    if (isSkuConflict(error)) {
      throw new AppError(
        "That SKU is already used by another product in this shop.",
        409,
      );
    }
    throw error;
  }
}

export async function updateProduct(
  organizationId: string,
  productId: string,
  input: UpdateProductInput,
) {
  try {
    const [product] = await db
      .update(products)
      .set({ ...input, updatedAt: new Date() })
      .where(
        and(
          eq(products.id, productId),
          eq(products.organizationId, organizationId),
          eq(products.isActive, true),
        ),
      )
      .returning({
        id: products.id,
        name: products.name,
        sku: products.sku,
        description: products.description,
        sellingPriceMinor: products.sellingPriceMinor,
        costPriceMinor: products.costPriceMinor,
        unit: products.unit,
        onHandQuantity: products.onHandQuantity,
        reorderLevel: products.reorderLevel,
        isActive: products.isActive,
        createdAt: products.createdAt,
      });

    if (!product) throw new AppError("Product not found.", 404);
    return product;
  } catch (error) {
    if (isSkuConflict(error)) {
      throw new AppError(
        "That SKU is already used by another product in this shop.",
        409,
      );
    }
    throw error;
  }
}
