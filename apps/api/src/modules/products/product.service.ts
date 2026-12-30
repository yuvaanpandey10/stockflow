import { and, asc, count, desc, eq, gt, ilike, lte, or } from "drizzle-orm";
import { db } from "../../db/client.js";
import { categories } from "../../db/schema/categories.js";
import { products } from "../../db/schema/products.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { AppError } from "../../utils/app-error.js";
import type {
  CreateProductInput,
  UpdateProductInput,
  ListProductsQuery,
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

export async function listProducts(
  organizationId: string,
  query: ListProductsQuery,
) {
  const filters = [
    eq(products.organizationId, organizationId),
    eq(products.isActive, true),
  ];
  if (query.search) {
    const term = `%${query.search.replace(/[\\\\%_]/g, "\\\\$&")}%`;
    filters.push(or(ilike(products.name, term), ilike(products.sku, term))!);
  }

  if (query.categoryId) {
    filters.push(eq(products.categoryId, query.categoryId));
  }

  if (query.stockStatus === "low") {
    filters.push(lte(products.onHandQuantity, products.reorderLevel));
  } else if (query.stockStatus === "in-stock") {
    filters.push(gt(products.onHandQuantity, products.reorderLevel));
  }

  const where = and(...filters);
  const sortColumns = {
    name: products.name,
    sku: products.sku,
    price: products.sellingPriceMinor,
    stock: products.onHandQuantity,
    createdAt: products.createdAt,
  } as const;
  const sortColumn = sortColumns[query.sortBy];
  const order =
    query.sortDirection === "desc"
      ? [desc(sortColumn), asc(products.id)]
      : [asc(sortColumn), asc(products.id)];
  const offset = (query.page - 1) * query.pageSize;

  const [items, totalRows] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        description: products.description,
        imageUrl: products.imageUrl,
        categoryId: products.categoryId,
        sellingPriceMinor: products.sellingPriceMinor,
        costPriceMinor: products.costPriceMinor,
        unit: products.unit,
        onHandQuantity: products.onHandQuantity,
        reorderLevel: products.reorderLevel,
        isActive: products.isActive,
        createdAt: products.createdAt,
      })
      .from(products)
      .where(where)
      .orderBy(...order)
      .limit(query.pageSize)
      .offset(offset),
    db.select({ total: count() }).from(products).where(where),
  ]);

  const total = totalRows[0]?.total ?? 0;
  return {
    products: items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getProduct(organizationId: string, productId: string) {
  const [product] = await db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      description: products.description,
      imageUrl: products.imageUrl,
      categoryId: products.categoryId,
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
        eq(products.id, productId),
        eq(products.organizationId, organizationId),
        eq(products.isActive, true),
      ),
    )
    .limit(1);

  if (!product) throw new AppError("Product not found.", 404);
  return product;
}

export async function createProduct(
  organizationId: string,
  actorUserId: string,
  input: CreateProductInput,
) {
  try {
    return await db.transaction(async (tx) => {
      if (input.categoryId) {
        const [category] = await tx
          .select({ id: categories.id })
          .from(categories)
          .where(
            and(
              eq(categories.id, input.categoryId),
              eq(categories.organizationId, organizationId),
            ),
          )
          .limit(1);

        if (!category) {
          throw new AppError(
            "The selected category does not exist in this shop.",
            404,
          );
        }
      }

      const [product] = await tx
        .insert(products)
        .values({
          organizationId,
          name: input.name,
          sku: input.sku,
          description: input.description,
          imageUrl: input.imageUrl ?? null,
          categoryId: input.categoryId ?? null,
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
          categoryId: products.categoryId,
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
    return await db.transaction(async (tx) => {
      if (input.categoryId) {
        const [category] = await tx
          .select({ id: categories.id })
          .from(categories)
          .where(
            and(
              eq(categories.id, input.categoryId),
              eq(categories.organizationId, organizationId),
            ),
          )
          .limit(1);

        if (!category) {
          throw new AppError(
            "The selected category does not exist in this shop.",
            404,
          );
        }
      }

      const [product] = await tx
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
          categoryId: products.categoryId,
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

export async function archiveProduct(
  organizationId: string,
  productId: string,
) {
  const [archived] = await db
    .update(products)
    .set({ isActive: false, updatedAt: new Date() })
    .where(
      and(
        eq(products.id, productId),
        eq(products.organizationId, organizationId),
        eq(products.isActive, true),
        eq(products.onHandQuantity, 0),
      ),
    )
    .returning({ id: products.id, isActive: products.isActive });

  if (archived) return archived;

  const [existing] = await db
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

  if (!existing) throw new AppError("Product not found.", 404);

  throw new AppError(
    "Products with stock on hand cannot be archived. Record a stock adjustment to zero first.",
    409,
  );
}
