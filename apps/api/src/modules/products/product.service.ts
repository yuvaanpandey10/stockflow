import { and, asc, count, desc, eq, ilike, or } from "drizzle-orm";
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
    filters.push(
      or(ilike(products.name, term), ilike(products.sku, term))!,
    );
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
  const order = query.sortDirection === "desc"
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
