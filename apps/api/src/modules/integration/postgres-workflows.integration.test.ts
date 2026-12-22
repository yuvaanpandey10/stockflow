import { randomUUID } from "node:crypto";
import request from "supertest";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { closeDatabaseConnection, db } from "../../db/client.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";
import { products } from "../../db/schema/products.js";
import { saleItems, sales } from "../../db/schema/sales.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";
import { createOrganization } from "../organizations/organization.service.js";
import {
  adjustProductStock,
  listProductMovements,
} from "../products/inventory.service.js";
import { createProduct, listProducts } from "../products/product.service.js";
import { createSale, getSale, listSales } from "../sales/sales.service.js";

const describeWithDatabase =
  process.env.RUN_DB_INTEGRATION === "true" ? describe : describe.skip;

describeWithDatabase("PostgreSQL workflow integration", () => {
  let userId = "";
  let organizationAId = "";
  let organizationBId = "";
  let productAId = "";
  let concurrentProductId = "";

  beforeAll(async () => {
    const [user] = await db
      .insert(users)
      .values({
        emailNormalized: `integration-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Integration",
        lastName: "Tester",
      })
      .returning({ id: users.id });

    if (!user) throw new Error("Could not create integration test user.");
    userId = user.id;

    const organizationA = await createOrganization(userId, {
      name: "Integration Shop A",
      slug: `integration-a-${randomUUID()}`,
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
    });
    organizationAId = organizationA.id;

    const organizationB = await createOrganization(userId, {
      name: "Integration Shop B",
      slug: `integration-b-${randomUUID()}`,
      currencyCode: "USD",
      timezone: "UTC",
    });
    organizationBId = organizationB.id;

    const product = await createProduct(organizationAId, userId, {
      name: "Integration Widget",
      sku: `WIDGET-${randomUUID().slice(0, 8)}`,
      description: "PostgreSQL integration fixture",
      sellingPriceMinor: 2500,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 10,
      reorderLevel: 2,
    });
    productAId = product.id;
  }, 15000);

  afterAll(async () => {
    try {
      for (const organizationId of [organizationAId, organizationBId]) {
        if (!organizationId) continue;

        await db
          .delete(saleItems)
          .where(eq(saleItems.organizationId, organizationId));
        await db.delete(sales).where(eq(sales.organizationId, organizationId));
        await db
          .delete(stockMovements)
          .where(eq(stockMovements.organizationId, organizationId));
        await db
          .delete(products)
          .where(eq(products.organizationId, organizationId));
        await db
          .delete(memberships)
          .where(eq(memberships.organizationId, organizationId));
        await db
          .delete(organizations)
          .where(eq(organizations.id, organizationId));
      }

      if (userId) {
        await db.delete(users).where(eq(users.id, userId));
      }
    } finally {
      await closeDatabaseConnection();
    }
  }, 15000);

  it("reports ready when the migrated PostgreSQL database responds", async () => {
    const response = await request(app).get("/api/health/ready");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      status: "ready",
      requestId: response.headers["x-request-id"],
    });
  });

  it("isolates product reads and rejects cross-shop checkout", async () => {
    const shopAProducts = await listProducts(organizationAId);
    const shopBProducts = await listProducts(organizationBId);

    expect(shopAProducts.map((product) => product.id)).toContain(productAId);
    expect(shopBProducts).toHaveLength(0);

    await expect(
      createSale(organizationBId, userId, {
        items: [{ productId: productAId, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(await listSales(organizationBId)).toHaveLength(0);
  });

  it("blocks cross-shop stock mutations, movement reads, and sale reads", async () => {
    const product = await createProduct(organizationAId, userId, {
      name: "Isolation Widget",
      sku: `ISOLATION-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1500,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 10,
      reorderLevel: 1,
    });

    await expect(
      adjustProductStock(organizationBId, product.id, userId, {
        quantityDelta: 1,
        reason: "Cross-shop mutation attempt",
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    await expect(
      listProductMovements(organizationBId, product.id),
    ).rejects.toMatchObject({ statusCode: 404 });

    const [after] = (await listProducts(organizationAId)).filter(
      (item) => item.id === product.id,
    );
    expect(after.onHandQuantity).toBe(10);

    const sale = await createSale(organizationAId, userId, {
      items: [{ productId: product.id, quantity: 1 }],
    });

    await expect(getSale(organizationBId, sale.id)).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(await listSales(organizationBId)).toHaveLength(0);
  });

  it("keeps stock balances, movements, and sale snapshots consistent", async () => {
    const adjustment = await adjustProductStock(
      organizationAId,
      productAId,
      userId,
      { quantityDelta: 5, reason: "Integration stock receipt" },
    );
    expect(adjustment.product.onHandQuantity).toBe(15);
    expect(adjustment.movement.quantityAfter).toBe(15);

    const sale = await createSale(organizationAId, userId, {
      items: [{ productId: productAId, quantity: 4 }],
    });

    expect(sale.currencyCode).toBe("NPR");
    expect(sale.totalMinor).toBe(10000);
    expect(sale.items).toHaveLength(1);
    expect(sale.items[0]).toMatchObject({
      productId: productAId,
      productName: "Integration Widget",
      quantity: 4,
      unitPriceMinor: 2500,
      lineTotalMinor: 10000,
    });

    const [product] = await listProducts(organizationAId);
    expect(product.onHandQuantity).toBe(11);

    const movements = await listProductMovements(organizationAId, productAId);
    expect(
      movements.reduce((total, movement) => total + movement.quantityDelta, 0),
    ).toBe(11);
    expect(
      movements.find((movement) => movement.type === "sale"),
    ).toMatchObject({
      type: "sale",
      quantityDelta: -4,
      quantityAfter: 11,
    });
  });

  it("rolls back a checkout when stock is insufficient", async () => {
    const salesBefore = await listSales(organizationAId);
    const movementsBefore = await listProductMovements(
      organizationAId,
      productAId,
    );

    await expect(
      createSale(organizationAId, userId, {
        items: [{ productId: productAId, quantity: 100 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

    const salesAfter = await listSales(organizationAId);
    const movementsAfter = await listProductMovements(
      organizationAId,
      productAId,
    );
    const [product] = await listProducts(organizationAId);

    expect(salesAfter).toHaveLength(salesBefore.length);
    expect(movementsAfter).toHaveLength(movementsBefore.length);
    expect(product.onHandQuantity).toBe(11);
  });

  it("prevents concurrent checkouts from overselling the same product", async () => {
    const product = await createProduct(organizationAId, userId, {
      name: "Concurrent Widget",
      sku: `RACE-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1000,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 5,
      reorderLevel: 0,
    });
    concurrentProductId = product.id;

    const results = await Promise.allSettled([
      createSale(organizationAId, userId, {
        items: [{ productId: concurrentProductId, quantity: 4 }],
      }),
      createSale(organizationAId, userId, {
        items: [{ productId: concurrentProductId, quantity: 4 }],
      }),
    ]);

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const shopProducts = await listProducts(organizationAId);
    const remainingProduct = shopProducts.find(
      (item) => item.id === concurrentProductId,
    );
    expect(remainingProduct?.onHandQuantity).toBe(1);

    const movements = await listProductMovements(
      organizationAId,
      concurrentProductId,
    );
    expect(
      movements.reduce((total, movement) => total + movement.quantityDelta, 0),
    ).toBe(1);
    expect(
      movements.filter((movement) => movement.type === "sale"),
    ).toHaveLength(1);
  });
});
