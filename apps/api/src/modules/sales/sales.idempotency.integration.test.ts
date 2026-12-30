import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabaseConnection, db } from "../../db/client.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";
import { products } from "../../db/schema/products.js";
import { saleItems, sales } from "../../db/schema/sales.js";
import { stockMovements } from "../../db/schema/stock-movements.js";
import { users } from "../../db/schema/users.js";
import { getDashboardSummary } from "../dashboard/dashboard.service.js";
import { createOrganization } from "../organizations/organization.service.js";
import { getShopReport } from "../reports/reports.service.js";
import { createProduct, listProducts } from "../products/product.service.js";
import { listProductMovements } from "../products/inventory.service.js";
import { cancelSale, createSale, getSale, listSales } from "./sales.service.js";

const describeWithDatabase =
  process.env.RUN_DB_INTEGRATION === "true" ? describe : describe.skip;

describeWithDatabase("PostgreSQL sale idempotency scope", () => {
  let userId = "";
  let organizationAId = "";
  let organizationBId = "";
  let productAId = "";
  let productBId = "";
  let cancellationProductId = "";

  beforeAll(async () => {
    const [user] = await db
      .insert(users)
      .values({
        emailNormalized: `idempotency-scope-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Idempotency",
        lastName: "Tester",
      })
      .returning({ id: users.id });

    if (!user) throw new Error("Could not create idempotency test user.");
    userId = user.id;

    const organizationA = await createOrganization(userId, {
      name: "Idempotency Shop A",
      slug: `idempotency-a-${randomUUID()}`,
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
    });
    organizationAId = organizationA.id;

    const organizationB = await createOrganization(userId, {
      name: "Idempotency Shop B",
      slug: `idempotency-b-${randomUUID()}`,
      currencyCode: "USD",
      timezone: "UTC",
    });
    organizationBId = organizationB.id;

    const productA = await createProduct(organizationAId, userId, {
      name: "Shop A Idempotency Product",
      sku: `IDEMP-A-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1200,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 5,
      reorderLevel: 0,
    });
    productAId = productA.id;

    const productB = await createProduct(organizationBId, userId, {
      name: "Shop B Idempotency Product",
      sku: `IDEMP-B-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1500,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 5,
      reorderLevel: 0,
    });
    productBId = productB.id;

    const cancellationProduct = await createProduct(organizationAId, userId, {
      name: "Sale Cancellation Product",
      sku: `CANCEL-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 2500,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 4,
      reorderLevel: 0,
    });
    cancellationProductId = cancellationProduct.id;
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
      if (userId) await db.delete(users).where(eq(users.id, userId));
    } finally {
      await closeDatabaseConnection();
    }
  }, 15000);

  it("returns shop-local sales dates, stock valuation, low-stock alerts and movement activity", async () => {
    const dashboardProduct = await createProduct(organizationAId, userId, {
      name: "Dashboard Valuation Fixture",
      sku: `DASH-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1200,
      costPriceMinor: 500,
      unit: "each",
      openingQuantity: 2,
      reorderLevel: 2,
    });

    const dashboard = await getDashboardSummary(
      organizationAId,
      new Date("2026-12-26T00:30:00.000Z"),
    );

    expect(dashboard.currencyCode).toBe("NPR");
    expect(dashboard.timezone).toBe("Asia/Kathmandu");
    expect(dashboard.range.start).toBe("2026-12-19T18:15:00.000Z");
    expect(dashboard.range.end).toBe("2026-12-26T18:15:00.000Z");
    expect(dashboard.summary.stockValueMinor).toBe(1000);
    expect(dashboard.summary.productsWithoutCost).toBe(2);
    expect(dashboard.summary.lowStockCount).toBeGreaterThanOrEqual(1);
    expect(dashboard.lowStockProducts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: dashboardProduct.id,
          onHandQuantity: 2,
          reorderLevel: 2,
        }),
      ]),
    );
    expect(dashboard.recentActivity).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "opening_balance",
          productName: "Dashboard Valuation Fixture",
          quantityDelta: 2,
          actorFirstName: "Idempotency",
        }),
      ]),
    );

    const otherShopDashboard = await getDashboardSummary(
      organizationBId,
      new Date("2026-12-26T00:30:00.000Z"),
    );
    expect(otherShopDashboard.currencyCode).toBe("USD");
    expect(otherShopDashboard.summary.stockValueMinor).toBe(0);
    expect(otherShopDashboard.lowStockProducts).toHaveLength(0);
    expect(
      otherShopDashboard.recentActivity.every(
        (activity) => activity.productName !== "Dashboard Valuation Fixture",
      ),
    ).toBe(true);
  });

  it("applies and snapshots exclusive and inclusive shop tax at checkout", async () => {
    await db
      .update(organizations)
      .set({ taxRateBasisPoints: 1300, taxInclusive: false })
      .where(eq(organizations.id, organizationAId));
    const exclusive = await createSale(organizationAId, userId, {
      items: [{ productId: productAId, quantity: 1 }],
    });
    if (!exclusive) throw new Error("Exclusive-tax sale creation failed.");
    expect(exclusive.subtotalMinor).toBe(1200);
    expect(exclusive.taxMinor).toBe(156);
    expect(exclusive.totalMinor).toBe(1356);
    expect(exclusive.taxInclusive).toBe(false);

    await db
      .update(organizations)
      .set({ taxInclusive: true })
      .where(eq(organizations.id, organizationAId));
    const inclusive = await createSale(organizationAId, userId, {
      items: [{ productId: productAId, quantity: 1 }],
    });
    if (!inclusive) throw new Error("Inclusive-tax sale creation failed.");
    expect(inclusive.subtotalMinor).toBe(1062);
    expect(inclusive.taxMinor).toBe(138);
    expect(inclusive.totalMinor).toBe(1200);
    expect(inclusive.taxInclusive).toBe(true);

    await db
      .update(organizations)
      .set({ taxRateBasisPoints: 0, taxInclusive: false })
      .where(eq(organizations.id, organizationAId));

    // Keep this tax-calculation test isolated from later inventory/dashboard tests.
    await cancelSale(organizationAId, userId, exclusive.id);
    await cancelSale(organizationAId, userId, inclusive.id);
  });

  it("cancels a sale once and restores stock with an immutable reversal movement", async () => {
    const sale = await createSale(organizationAId, userId, {
      items: [{ productId: cancellationProductId, quantity: 2 }],
    });
    if (!sale) throw new Error("Sale creation failed in cancellation test.");
    expect(sale.status).toBe("completed");

    const cancelled = await cancelSale(organizationAId, userId, sale.id);
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.items).toHaveLength(1);
    expect(cancelled.items[0]?.quantity).toBe(2);

    await expect(
      cancelSale(organizationAId, userId, sale.id),
    ).rejects.toMatchObject({ statusCode: 409 });

    const product = (
      await listProducts(organizationAId, {
        page: 1,
        pageSize: 100,
        search: "",
        sortBy: "name",
        sortDirection: "asc",
      })
    ).products.find((item) => item.id === cancellationProductId);
    expect(product?.onHandQuantity).toBe(4);

    const movements = await listProductMovements(
      organizationAId,
      cancellationProductId,
    );
    expect(
      movements.filter((movement) => movement.type === "sale"),
    ).toHaveLength(1);
    expect(
      movements.filter((movement) => movement.type === "sale_reversal"),
    ).toHaveLength(1);

    const listedSale = (await listSales(organizationAId)).find(
      (item) => item.id === sale.id,
    );
    expect(listedSale?.status).toBe("cancelled");
    expect((await getSale(organizationAId, sale.id)).status).toBe("cancelled");

    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const dashboard = await getDashboardSummary(organizationAId, now);
    expect(dashboard.summary.todaySaleCount).toBe(0);
    expect(dashboard.summary.todaySalesMinor).toBe(0);
    expect(dashboard.recentSales).toHaveLength(0);

    const report = await getShopReport(organizationAId, {
      startDate: today,
      endDate: today,
    });
    expect(report.summary.saleCount).toBe(0);
    expect(report.summary.salesMinor).toBe(0);
    expect(report.sales).toHaveLength(0);
  });

  it("scopes an idempotency key to its shop and replays each shop independently", async () => {
    const key = `shared-checkout-${randomUUID()}`;
    const inputA = { items: [{ productId: productAId, quantity: 2 }] };
    const inputB = { items: [{ productId: productBId, quantity: 2 }] };

    const firstA = await createSale(organizationAId, userId, inputA, key);
    const replayA = await createSale(organizationAId, userId, inputA, key);
    const firstB = await createSale(organizationBId, userId, inputB, key);
    const replayB = await createSale(organizationBId, userId, inputB, key);

    if (!firstA || !replayA || !firstB || !replayB) {
      throw new Error("Idempotency scope fixtures were not created.");
    }

    expect(replayA.id).toBe(firstA.id);
    expect(replayB.id).toBe(firstB.id);
    expect(firstA.id).not.toBe(firstB.id);
    expect(firstA.currencyCode).toBe("NPR");
    expect(firstB.currencyCode).toBe("USD");

    const productA = (
      await listProducts(organizationAId, {
        page: 1,
        pageSize: 100,
        search: "",
        sortBy: "name",
        sortDirection: "asc",
      })
    ).products.find((product) => product.id === productAId);
    const productB = (
      await listProducts(organizationBId, {
        page: 1,
        pageSize: 100,
        search: "",
        sortBy: "name",
        sortDirection: "asc",
      })
    ).products.find((product) => product.id === productBId);
    expect(productA?.onHandQuantity).toBe(3);
    expect(productB?.onHandQuantity).toBe(3);

    const movementsA = await db
      .select({ type: stockMovements.type, sourceId: stockMovements.sourceId })
      .from(stockMovements)
      .where(eq(stockMovements.productId, productAId));
    const movementsB = await db
      .select({ type: stockMovements.type, sourceId: stockMovements.sourceId })
      .from(stockMovements)
      .where(eq(stockMovements.productId, productBId));
    const saleMovementsA = movementsA.filter(
      (movement) => movement.type === "sale" && movement.sourceId === firstA.id,
    );
    const saleMovementsB = movementsB.filter(
      (movement) => movement.type === "sale" && movement.sourceId === firstB.id,
    );
    expect(saleMovementsA).toHaveLength(1);
    expect(saleMovementsB).toHaveLength(1);

    await expect(
      createSale(
        organizationAId,
        userId,
        { items: [{ productId: productAId, quantity: 1 }] },
        key,
      ),
    ).rejects.toMatchObject({ statusCode: 409 });

    const unchangedA = (
      await listProducts(organizationAId, {
        page: 1,
        pageSize: 100,
        search: "",
        sortBy: "name",
        sortDirection: "asc",
      })
    ).products.find((product) => product.id === productAId);
    expect(unchangedA?.onHandQuantity).toBe(3);
  });
});
