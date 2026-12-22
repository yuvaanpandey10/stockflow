import { createHash } from "node:crypto";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { organizations } from "../../db/schema/organizations.js";
import { products } from "../../db/schema/products.js";
import { saleItems, sales } from "../../db/schema/sales.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import type { CreateSaleInput } from "./sales.schemas.js";

export async function createSale(
  organizationId: string,
  actorUserId: string,
  input: CreateSaleInput,
  idempotencyKey?: string,
) {
  const requestHash = createHash("sha256")
    .update(
      JSON.stringify(
        [...input.items].sort((a, b) => a.productId.localeCompare(b.productId)),
      ),
    )
    .digest("hex");

  const result = await db.transaction(async (tx) => {
    const [organization] = await tx
      .select({ currencyCode: organizations.currencyCode })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    if (!organization) throw new AppError("Shop not found.", 404);

    let claimedSaleId: string | undefined;
    if (idempotencyKey) {
      const [claimedSale] = await tx
        .insert(sales)
        .values({
          organizationId,
          createdByUserId: actorUserId,
          currencyCode: organization.currencyCode,
          totalMinor: 0,
          idempotencyKey,
          requestHash,
        })
        .onConflictDoNothing()
        .returning({ id: sales.id });

      if (!claimedSale) {
        const [existingSale] = await tx
          .select({ id: sales.id, requestHash: sales.requestHash })
          .from(sales)
          .where(
            and(
              eq(sales.organizationId, organizationId),
              eq(sales.idempotencyKey, idempotencyKey),
            ),
          )
          .limit(1);
        if (!existingSale) {
          throw new AppError(
            "Checkout could not be safely replayed. Please retry.",
            409,
          );
        }
        if (existingSale.requestHash !== requestHash) {
          throw new AppError(
            "This idempotency key was already used for a different checkout.",
            409,
          );
        }
        return { replayedSaleId: existingSale.id } as const;
      }
      claimedSaleId = claimedSale.id;
    }
    const requested = [...input.items].sort((a, b) =>
      a.productId.localeCompare(b.productId),
    );
    const ids = requested.map((item) => item.productId);
    const lockedProducts = await tx
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        unit: products.unit,
        sellingPriceMinor: products.sellingPriceMinor,
        onHandQuantity: products.onHandQuantity,
        isActive: products.isActive,
      })
      .from(products)
      .where(
        and(
          eq(products.organizationId, organizationId),
          sql`${products.id} in (${sql.join(
            ids.map((id) => sql`${id}::uuid`),
            sql`, `,
          )})`,
        ),
      )
      .orderBy(asc(products.id))
      .for("update");

    const byId = new Map(
      lockedProducts.map((product) => [product.id, product]),
    );
    if (lockedProducts.length !== requested.length) {
      throw new AppError(
        "One or more products are not available in this shop.",
        404,
      );
    }

    const lineItems = requested.map((item) => {
      const product = byId.get(item.productId)!;
      if (!product.isActive) {
        throw new AppError(`${product.name} is no longer available.`, 409);
      }
      if (product.onHandQuantity < item.quantity) {
        throw new AppError(
          `Not enough stock for ${product.name}. Available: ${product.onHandQuantity}.`,
          409,
        );
      }
      const lineTotalMinor = product.sellingPriceMinor * item.quantity;
      if (!Number.isSafeInteger(lineTotalMinor)) {
        throw new AppError("Sale total exceeds the supported amount.", 400);
      }
      return { product, quantity: item.quantity, lineTotalMinor };
    });

    const totalMinor = lineItems.reduce(
      (total, item) => total + item.lineTotalMinor,
      0,
    );
    if (!Number.isSafeInteger(totalMinor)) {
      throw new AppError("Sale total exceeds the supported amount.", 400);
    }

    let saleId = claimedSaleId;
    if (saleId) {
      await tx
        .update(sales)
        .set({ totalMinor })
        .where(
          and(eq(sales.organizationId, organizationId), eq(sales.id, saleId)),
        );
    } else {
      const [sale] = await tx
        .insert(sales)
        .values({
          organizationId,
          createdByUserId: actorUserId,
          currencyCode: organization.currencyCode,
          totalMinor,
        })
        .returning({ id: sales.id });
      saleId = sale.id;
    }

    for (const item of lineItems) {
      const [updated] = await tx
        .update(products)
        .set({
          onHandQuantity: sql`${products.onHandQuantity} - ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(products.id, item.product.id),
            eq(products.organizationId, organizationId),
            eq(products.isActive, true),
            sql`${products.onHandQuantity} >= ${item.quantity}`,
          ),
        )
        .returning({ onHandQuantity: products.onHandQuantity });

      if (!updated) {
        throw new AppError(
          `Stock changed while checking out ${item.product.name}. Please try again.`,
          409,
        );
      }

      await tx.insert(saleItems).values({
        organizationId,
        saleId: saleId!,
        productId: item.product.id,
        productName: item.product.name,
        sku: item.product.sku,
        unit: item.product.unit,
        quantity: item.quantity,
        unitPriceMinor: item.product.sellingPriceMinor,
        lineTotalMinor: item.lineTotalMinor,
      });

      await tx.insert(stockMovements).values({
        organizationId,
        productId: item.product.id,
        actorUserId,
        type: "sale",
        quantityDelta: -item.quantity,
        quantityAfter: updated.onHandQuantity,
        reason: `Sale ${saleId!}`,
        sourceType: "sale",
        sourceId: saleId!,
      });
    }

    const [createdSale] = await tx
      .select({
        id: sales.id,
        currencyCode: sales.currencyCode,
        totalMinor: sales.totalMinor,
        createdAt: sales.createdAt,
        createdByFirstName: users.firstName,
        createdByLastName: users.lastName,
      })
      .from(sales)
      .innerJoin(users, eq(sales.createdByUserId, users.id))
      .where(
        and(eq(sales.organizationId, organizationId), eq(sales.id, saleId!)),
      )
      .limit(1);
    if (!createdSale) {
      throw new AppError("Sale could not be loaded after checkout.", 500);
    }

    const createdItems = await tx
      .select({
        id: saleItems.id,
        productId: saleItems.productId,
        productName: saleItems.productName,
        sku: saleItems.sku,
        unit: saleItems.unit,
        quantity: saleItems.quantity,
        unitPriceMinor: saleItems.unitPriceMinor,
        lineTotalMinor: saleItems.lineTotalMinor,
      })
      .from(saleItems)
      .where(
        and(
          eq(saleItems.organizationId, organizationId),
          eq(saleItems.saleId, saleId!),
        ),
      )
      .orderBy(asc(saleItems.productName));

    return {
      sale: { ...createdSale, items: createdItems },
      replayedSaleId: null,
    } as const;
  });

  if (result.replayedSaleId) {
    return getSale(organizationId, result.replayedSaleId);
  }
  return result.sale;
}

export async function getSale(organizationId: string, saleId: string) {
  const [sale] = await db
    .select({
      id: sales.id,
      currencyCode: sales.currencyCode,
      totalMinor: sales.totalMinor,
      createdAt: sales.createdAt,
      createdByFirstName: users.firstName,
      createdByLastName: users.lastName,
    })
    .from(sales)
    .innerJoin(users, eq(sales.createdByUserId, users.id))
    .where(and(eq(sales.organizationId, organizationId), eq(sales.id, saleId)))
    .limit(1);
  if (!sale) throw new AppError("Sale not found.", 404);

  const items = await db
    .select({
      id: saleItems.id,
      productId: saleItems.productId,
      productName: saleItems.productName,
      sku: saleItems.sku,
      unit: saleItems.unit,
      quantity: saleItems.quantity,
      unitPriceMinor: saleItems.unitPriceMinor,
      lineTotalMinor: saleItems.lineTotalMinor,
    })
    .from(saleItems)
    .where(
      and(
        eq(saleItems.organizationId, organizationId),
        eq(saleItems.saleId, saleId),
      ),
    )
    .orderBy(asc(saleItems.productName));

  return { ...sale, items };
}

export async function listSales(organizationId: string) {
  const rows = await db
    .select({
      id: sales.id,
      currencyCode: sales.currencyCode,
      totalMinor: sales.totalMinor,
      createdAt: sales.createdAt,
      createdByFirstName: users.firstName,
      createdByLastName: users.lastName,
    })
    .from(sales)
    .innerJoin(users, eq(sales.createdByUserId, users.id))
    .where(eq(sales.organizationId, organizationId))
    .orderBy(desc(sales.createdAt), desc(sales.id))
    .limit(100);

  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const itemRows = await db
    .select({
      id: saleItems.id,
      saleId: saleItems.saleId,
      productId: saleItems.productId,
      productName: saleItems.productName,
      sku: saleItems.sku,
      unit: saleItems.unit,
      quantity: saleItems.quantity,
      unitPriceMinor: saleItems.unitPriceMinor,
      lineTotalMinor: saleItems.lineTotalMinor,
    })
    .from(saleItems)
    .where(
      and(
        eq(saleItems.organizationId, organizationId),
        sql`${saleItems.saleId} in (${sql.join(
          ids.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`,
      ),
    )
    .orderBy(asc(saleItems.productName));

  const itemsBySale = new Map<string, typeof itemRows>();
  for (const item of itemRows) {
    const current = itemsBySale.get(item.saleId) ?? [];
    current.push(item);
    itemsBySale.set(item.saleId, current);
  }

  return rows.map((row) => ({
    ...row,
    items: itemsBySale.get(row.id) ?? [],
  }));
}
