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
import { createOrganization } from "../organizations/organization.service.js";
import { createProduct, listProducts } from "../products/product.service.js";
import { listProductMovements } from "../products/inventory.service.js";
import { createSale } from "./sales.service.js";

const describeWithDatabase =
  process.env.RUN_DB_INTEGRATION === "true" ? describe : describe.skip;

describeWithDatabase("PostgreSQL sale idempotency scope", () => {
  let userId = "";
  let organizationAId = "";
  let organizationBId = "";
  let productAId = "";
  let productBId = "";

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

    const movementsA = await listProductMovements(organizationAId, productAId);
    const movementsB = await listProductMovements(organizationBId, productBId);
    const saleMovementsA = movementsA.filter(
      (movement) => movement.type === "sale",
    );
    const saleMovementsB = movementsB.filter(
      (movement) => movement.type === "sale",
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
