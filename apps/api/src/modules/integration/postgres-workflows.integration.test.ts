import argon2 from "argon2";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { env } from "../../config/env.js";
import { sessions } from "../../db/schema/sessions.js";
import { createSessionToken, hashSessionToken } from "../auth/session-token.js";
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
  receiveProductStock,
  listProductMovements,
} from "../products/inventory.service.js";
import {
  archiveProduct,
  createProduct,
  listProducts,
} from "../products/product.service.js";
import { createSale, getSale, listSales } from "../sales/sales.service.js";

const describeWithDatabase =
  process.env.RUN_DB_INTEGRATION === "true" ? describe : describe.skip;

describeWithDatabase("PostgreSQL workflow integration", () => {
  const listQuery = {
    page: 1,
    pageSize: 100,
    search: "",
    sortBy: "name" as const,
    sortDirection: "asc" as const,
  };
  let userId = "";
  let sessionToken = "";
  let organizationAId = "";
  let organizationBId = "";
  let productAId = "";
  let concurrentProductId = "";

  beforeAll(async () => {
    const [user] = await db
      .insert(users)
      .values({
        emailNormalized: `integration-${randomUUID()}@example.test`,
        passwordHash: await argon2.hash("Integration-Password-42!"),
        firstName: "Integration",
        lastName: "Tester",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: users.id });

    if (!user) throw new Error("Could not create integration test user.");
    userId = user.id;
    sessionToken = createSessionToken();
    await db.insert(sessions).values({
      userId,
      tokenHash: hashSessionToken(sessionToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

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

  it("logs in, receives stock, and completes checkout through authenticated API routes", async () => {
    const [user] = await db
      .select({ email: users.emailNormalized })
      .from(users)
      .where(eq(users.id, userId));
    if (!user) throw new Error("Integration login fixture is missing.");

    const login = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", env.CLIENT_URL)
      .send({
        email: user.email.toUpperCase(),
        password: "Integration-Password-42!",
      });

    expect(login.status).toBe(200);
    expect(login.body).toMatchObject({
      success: true,
      user: {
        email: user.email,
        firstName: "Integration",
        lastName: "Tester",
      },
    });

    const cookieHeader = login.headers["set-cookie"];
    const cookieHeaders = Array.isArray(cookieHeader)
      ? cookieHeader
      : cookieHeader
        ? [cookieHeader]
        : [];
    const sessionCookie = cookieHeaders
      .find((value) => value.startsWith(`${env.SESSION_COOKIE_NAME}=`))
      ?.split(";")[0];
    if (!sessionCookie)
      throw new Error("Login did not issue a session cookie.");

    const session = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", sessionCookie);
    expect(session.status).toBe(200);
    expect(session.body.user.email).toBe(user.email);

    const invalidLogin = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", env.CLIENT_URL)
      .send({ email: user.email, password: "Incorrect-Password-42!" });
    expect(invalidLogin.status).toBe(401);
    expect(invalidLogin.body.message).toBe("Invalid email or password.");

    const product = await createProduct(organizationAId, userId, {
      name: "Authenticated API Workflow Product",
      sku: `AUTH-WORKFLOW-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 2500,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 8,
      reorderLevel: 1,
    });
    const api = (method: "post" | "get", path: string) =>
      request(app)
        [method](path)
        .set("Cookie", sessionCookie)
        .set("X-Organization-Id", organizationAId)
        .set("Origin", env.CLIENT_URL);

    const receipt = await api(
      "post",
      `/api/v1/products/${product.id}/receipts`,
    ).send({ quantity: 4, reason: "Authenticated API supplier delivery" });
    expect(receipt.status).toBe(201);
    expect(receipt.body.product.onHandQuantity).toBe(12);
    expect(receipt.body.movement).toMatchObject({
      type: "receipt",
      quantityDelta: 4,
      quantityAfter: 12,
    });

    const checkout = await api("post", "/api/v1/sales").send({
      items: [{ productId: product.id, quantity: 3 }],
    });
    expect(checkout.status).toBe(201);
    expect(checkout.body.sale).toMatchObject({
      currencyCode: "NPR",
      totalMinor: 7500,
      items: [
        {
          productId: product.id,
          quantity: 3,
          unitPriceMinor: 2500,
          lineTotalMinor: 7500,
        },
      ],
    });

    const movements = await api(
      "get",
      `/api/v1/products/${product.id}/movements`,
    );
    expect(movements.status).toBe(200);
    expect(movements.body.movements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "receipt",
          quantityDelta: 4,
          quantityAfter: 12,
        }),
        expect.objectContaining({
          type: "sale",
          quantityDelta: -3,
          quantityAfter: 9,
        }),
      ]),
    );

    const insufficientCheckout = await api("post", "/api/v1/sales").send({
      items: [{ productId: product.id, quantity: 10 }],
    });
    expect(insufficientCheckout.status).toBe(409);

    const remaining = (
      await listProducts(organizationAId, listQuery)
    ).products.find((candidate) => candidate.id === product.id);
    expect(remaining?.onHandQuantity).toBe(9);
  });

  it("isolates product reads and rejects cross-shop checkout", async () => {
    const shopAProducts = (await listProducts(organizationAId, listQuery))
      .products;
    const shopBProducts = (await listProducts(organizationBId, listQuery))
      .products;

    expect(shopAProducts.map((product) => product.id)).toContain(productAId);
    expect(shopBProducts).toHaveLength(0);

    await expect(
      createSale(organizationBId, userId, {
        items: [{ productId: productAId, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(await listSales(organizationBId)).toHaveLength(0);
  });

  it("searches, sorts, and paginates products within the selected shop", async () => {
    const prefix = `LIST-${randomUUID().slice(0, 8)}`;
    await createProduct(organizationAId, userId, {
      name: `${prefix} Zulu`,
      sku: `${prefix}-Z`,
      description: null,
      sellingPriceMinor: 3000,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 3,
      reorderLevel: 0,
    });
    await createProduct(organizationAId, userId, {
      name: `${prefix} Alpha`,
      sku: `${prefix}-A`,
      description: null,
      sellingPriceMinor: 1000,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 1,
      reorderLevel: 0,
    });

    await createProduct(organizationAId, userId, {
      name: `${prefix} Low`,
      sku: `${prefix}-L`,
      description: null,
      sellingPriceMinor: 2000,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 0,
      reorderLevel: 1,
    });
    const firstPage = await listProducts(organizationAId, {
      page: 1,
      pageSize: 1,
      search: prefix,
      sortBy: "name",
      sortDirection: "asc",
    });
    const secondPage = await listProducts(organizationAId, {
      page: 2,
      pageSize: 1,
      search: prefix,
      sortBy: "name",
      sortDirection: "asc",
    });
    expect(firstPage.products).toHaveLength(1);
    expect(firstPage.products[0]?.name).toBe(`${prefix} Alpha`);
    expect(secondPage.products[0]?.name).toBe(`${prefix} Low`);
    const thirdPage = await listProducts(organizationAId, {
      page: 3,
      pageSize: 1,
      search: prefix,
      sortBy: "name",
      sortDirection: "asc",
    });
    expect(thirdPage.products[0]?.name).toBe(`${prefix} Zulu`);
    expect(firstPage.pagination).toMatchObject({
      page: 1,
      pageSize: 1,
      total: 3,
      totalPages: 3,
    });

    const priceSorted = await listProducts(organizationAId, {
      page: 1,
      pageSize: 3,
      search: prefix,
      sortBy: "price",
      sortDirection: "desc",
    });
    expect(
      priceSorted.products.map((product) => product.sellingPriceMinor),
    ).toEqual([3000, 2000, 1000]);

    const lowStock = await listProducts(organizationAId, {
      page: 1,
      pageSize: 10,
      search: prefix,
      sortBy: "name",
      sortDirection: "asc",
      stockStatus: "low",
    });
    expect(lowStock.products.map((product) => product.name)).toEqual([
      `${prefix} Low`,
    ]);
    expect(lowStock.pagination.total).toBe(1);

    const inStock = await listProducts(organizationAId, {
      page: 1,
      pageSize: 10,
      search: prefix,
      sortBy: "name",
      sortDirection: "asc",
      stockStatus: "in-stock",
    });
    expect(inStock.products).toHaveLength(2);
    expect(inStock.pagination.total).toBe(2);
    const otherShop = await listProducts(organizationBId, {
      page: 1,
      pageSize: 10,
      search: prefix,
      sortBy: "name",
      sortDirection: "asc",
    });
    expect(otherShop.products).toHaveLength(0);
    expect(otherShop.pagination.total).toBe(0);
  });

  it("denies access to a suspended shop while preserving access to another shop", async () => {
    const cookie = `${env.SESSION_COOKIE_NAME}=${sessionToken}`;

    await db
      .update(organizations)
      .set({ status: "suspended" })
      .where(eq(organizations.id, organizationAId));

    try {
      const suspendedShopProducts = await request(app)
        .get("/api/v1/products")
        .set("Cookie", cookie)
        .set("X-Organization-Id", organizationAId);
      const activeShopProducts = await request(app)
        .get("/api/v1/products")
        .set("Cookie", cookie)
        .set("X-Organization-Id", organizationBId);

      expect(suspendedShopProducts.status).toBe(403);
      expect(activeShopProducts.status).toBe(200);
      expect(activeShopProducts.body.products).toHaveLength(0);
    } finally {
      await db
        .update(organizations)
        .set({ status: "active" })
        .where(eq(organizations.id, organizationAId));
    }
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

    const [after] = (
      await listProducts(organizationAId, listQuery)
    ).products.filter((item) => item.id === product.id);
    expect(after.onHandQuantity).toBe(10);

    const sale = await createSale(organizationAId, userId, {
      items: [{ productId: product.id, quantity: 1 }],
    });
    if (!sale) throw new Error("Integration sale fixture was not created.");

    await expect(getSale(organizationBId, sale.id)).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(await listSales(organizationBId)).toHaveLength(0);
  });

  it("keeps stock balances, movements, and sale snapshots consistent", async () => {
    const receipt = await receiveProductStock(
      organizationAId,
      productAId,
      userId,
      { quantity: 5, reason: "Integration supplier delivery" },
    );
    expect(receipt.product.onHandQuantity).toBe(15);
    expect(receipt.movement).toMatchObject({
      type: "receipt",
      quantityDelta: 5,
      quantityAfter: 15,
      reason: "Integration supplier delivery",
    });

    const sale = await createSale(organizationAId, userId, {
      items: [{ productId: productAId, quantity: 4 }],
    });
    if (!sale) throw new Error("Integration checkout fixture was not created.");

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

    const product = (
      await listProducts(organizationAId, listQuery)
    ).products.find((candidate) => candidate.id === productAId);
    expect(product?.onHandQuantity).toBe(11);

    const movements = await listProductMovements(organizationAId, productAId);
    expect(
      movements.reduce((total, movement) => total + movement.quantityDelta, 0),
    ).toBe(11);
    expect(
      movements.find((movement) => movement.type === "receipt"),
    ).toMatchObject({
      type: "receipt",
      quantityDelta: 5,
      quantityAfter: 15,
    });
    expect(
      movements.find((movement) => movement.type === "sale"),
    ).toMatchObject({
      type: "sale",
      quantityDelta: -4,
      quantityAfter: 11,
    });
  });

  it("replays a checkout with the same idempotency key without deducting stock twice", async () => {
    const product = await createProduct(organizationAId, userId, {
      name: "Idempotent Checkout Product",
      sku: `IDEMP-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1750,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 5,
      reorderLevel: 0,
    });
    const key = `checkout-${randomUUID()}`;
    const input = { items: [{ productId: product.id, quantity: 2 }] };
    const first = await createSale(organizationAId, userId, input, key);
    const replay = await createSale(organizationAId, userId, input, key);
    if (!first || !replay) {
      throw new Error("Idempotent checkout fixture was not created.");
    }
    expect(replay.id).toBe(first.id);
    expect(replay.totalMinor).toBe(first.totalMinor);
    const after = (
      await listProducts(organizationAId, listQuery)
    ).products.find((item) => item.id === product.id);
    expect(after?.onHandQuantity).toBe(3);
    const movements = await listProductMovements(organizationAId, product.id);
    expect(
      movements.filter((movement) => movement.type === "sale"),
    ).toHaveLength(1);

    await expect(
      createSale(
        organizationAId,
        userId,
        { items: [{ productId: product.id, quantity: 1 }] },
        key,
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("does not deduct any item when a multi-product checkout has insufficient stock", async () => {
    const first = await createProduct(organizationAId, userId, {
      name: "Atomic Checkout First",
      sku: `ATOMIC-FIRST-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1000,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 0,
      reorderLevel: 0,
    });
    const second = await createProduct(organizationAId, userId, {
      name: "Atomic Checkout Second",
      sku: `ATOMIC-SECOND-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1500,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 0,
      reorderLevel: 0,
    });

    const [availableProduct, constrainedProduct] = [first, second].sort(
      (a, b) => a.id.localeCompare(b.id),
    );
    await adjustProductStock(organizationAId, availableProduct.id, userId, {
      quantityDelta: 5,
      reason: "Atomic checkout fixture",
    });
    await adjustProductStock(organizationAId, constrainedProduct.id, userId, {
      quantityDelta: 1,
      reason: "Atomic checkout fixture",
    });

    const salesBefore = await listSales(organizationAId);
    const availableMovementsBefore = await listProductMovements(
      organizationAId,
      availableProduct.id,
    );
    const constrainedMovementsBefore = await listProductMovements(
      organizationAId,
      constrainedProduct.id,
    );

    await expect(
      createSale(organizationAId, userId, {
        items: [
          { productId: availableProduct.id, quantity: 1 },
          { productId: constrainedProduct.id, quantity: 2 },
        ],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

    const salesAfter = await listSales(organizationAId);
    const productsAfter = (await listProducts(organizationAId, listQuery))
      .products;
    const availableAfter = productsAfter.find(
      (product) => product.id === availableProduct.id,
    );
    const constrainedAfter = productsAfter.find(
      (product) => product.id === constrainedProduct.id,
    );
    const availableMovementsAfter = await listProductMovements(
      organizationAId,
      availableProduct.id,
    );
    const constrainedMovementsAfter = await listProductMovements(
      organizationAId,
      constrainedProduct.id,
    );

    expect(salesAfter).toHaveLength(salesBefore.length);
    expect(availableAfter?.onHandQuantity).toBe(5);
    expect(constrainedAfter?.onHandQuantity).toBe(1);
    expect(availableMovementsAfter).toHaveLength(
      availableMovementsBefore.length,
    );
    expect(constrainedMovementsAfter).toHaveLength(
      constrainedMovementsBefore.length,
    );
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
    const product = (
      await listProducts(organizationAId, listQuery)
    ).products.find((candidate) => candidate.id === productAId);

    expect(salesAfter).toHaveLength(salesBefore.length);
    expect(movementsAfter).toHaveLength(movementsBefore.length);
    expect(product?.onHandQuantity).toBe(11);
  });

  it("archives only zero-stock products and preserves historical records", async () => {
    const product = await createProduct(organizationAId, userId, {
      name: "Archive Workflow Product",
      sku: `ARCHIVE-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 900,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 2,
      reorderLevel: 0,
    });

    await expect(
      archiveProduct(organizationAId, product.id),
    ).rejects.toMatchObject({ statusCode: 409 });

    await adjustProductStock(organizationAId, product.id, userId, {
      quantityDelta: -2,
      reason: "Clear stock before product archive",
    });

    const archived = await archiveProduct(organizationAId, product.id);
    expect(archived).toMatchObject({ id: product.id, isActive: false });
    expect(
      (await listProducts(organizationAId, listQuery)).products.map(
        (item) => item.id,
      ),
    ).not.toContain(product.id);
    await expect(
      archiveProduct(organizationAId, product.id),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("completes an authenticated shop workflow without leaking data across shops", async () => {
    const cookie = `${env.SESSION_COOKIE_NAME}=${sessionToken}`;
    const origin = env.CLIENT_URL;
    const sku = `HTTP-${randomUUID().slice(0, 8)}`;

    const created = await request(app)
      .post("/api/v1/products")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({
        name: "HTTP Integration Widget",
        sku,
        sellingPriceMinor: 2000,
        openingQuantity: 6,
        reorderLevel: 1,
      });

    expect(created.status).toBe(201);
    const productId = created.body.product.id as string;

    const shopAProducts = await request(app)
      .get("/api/v1/products")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId);
    const shopBProducts = await request(app)
      .get("/api/v1/products")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId);

    expect(shopAProducts.status).toBe(200);
    expect(
      shopAProducts.body.products.map((item: { id: string }) => item.id),
    ).toContain(productId);
    expect(shopBProducts.status).toBe(200);
    expect(shopBProducts.body.products).toHaveLength(0);

    const crossShopAdjustment = await request(app)
      .post(`/api/v1/products/${productId}/adjustments`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId)
      .set("Origin", origin)
      .send({ quantityDelta: 1, reason: "Cross-shop attempt" });
    const crossShopMovements = await request(app)
      .get(`/api/v1/products/${productId}/movements`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId);
    const crossShopSale = await request(app)
      .post("/api/v1/sales")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId)
      .set("Origin", origin)
      .send({ items: [{ productId, quantity: 1 }] });

    expect(crossShopAdjustment.status).toBe(404);
    expect(crossShopMovements.status).toBe(404);
    expect(crossShopSale.status).toBe(404);

    const adjustment = await request(app)
      .post(`/api/v1/products/${productId}/adjustments`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({ quantityDelta: 2, reason: "Integration stock receipt" });
    expect(adjustment.status).toBe(201);
    expect(adjustment.body.product.onHandQuantity).toBe(8);

    const checkout = await request(app)
      .post("/api/v1/sales")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({ items: [{ productId, quantity: 3 }] });
    expect(checkout.status).toBe(201);
    expect(checkout.body.sale.totalMinor).toBe(6000);

    const saleId = checkout.body.sale.id as string;
    const ownerSale = await request(app)
      .get(`/api/v1/sales/${saleId}`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId);
    const otherShopSale = await request(app)
      .get(`/api/v1/sales/${saleId}`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId);
    const otherShopSales = await request(app)
      .get("/api/v1/sales")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId);

    expect(ownerSale.status).toBe(200);
    expect(ownerSale.body.sale.items[0].quantity).toBe(3);
    expect(otherShopSale.status).toBe(404);
    expect(otherShopSales.status).toBe(200);
    expect(otherShopSales.body.sales).toHaveLength(0);

    const today = new Date().toISOString().slice(0, 10);
    const otherShopReport = await request(app)
      .get(`/api/v1/reports?startDate=${today}&endDate=${today}`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId);
    const otherShopDashboard = await request(app)
      .get("/api/v1/dashboard")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId);

    expect(otherShopReport.status).toBe(200);
    expect(otherShopReport.body.report.summary.saleCount).toBe(0);
    expect(otherShopDashboard.status).toBe(200);
    expect(otherShopDashboard.body.dashboard.summary.productCount).toBe(0);
    expect(otherShopDashboard.body.dashboard.summary.todaySaleCount).toBe(0);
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

    const shopProducts = (await listProducts(organizationAId, listQuery))
      .products;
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

  it("revokes sessions on logout and rejects expired session tokens", async () => {
    const activeToken = createSessionToken();
    await db.insert(sessions).values({
      userId,
      tokenHash: hashSessionToken(activeToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const activeCookie = `${env.SESSION_COOKIE_NAME}=${activeToken}`;

    const authenticated = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", activeCookie);
    expect(authenticated.status).toBe(200);

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .set("Cookie", activeCookie)
      .set("Origin", env.CLIENT_URL);
    expect(logout.status).toBe(200);

    const revoked = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", activeCookie);
    expect(revoked.status).toBe(401);

    const expiredToken = createSessionToken();
    await db.insert(sessions).values({
      userId,
      tokenHash: hashSessionToken(expiredToken),
      expiresAt: new Date(Date.now() - 1000),
    });

    const expired = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", `${env.SESSION_COOKIE_NAME}=${expiredToken}`);
    expect(expired.status).toBe(401);
  });

  it("enforces staff permissions and immediately revokes suspended shop access", async () => {
    const [staff] = await db
      .insert(users)
      .values({
        emailNormalized: `staff-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Staff",
        lastName: "Tester",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: users.id });

    if (!staff) throw new Error("Could not create integration staff user.");

    const staffToken = createSessionToken();
    await db.insert(sessions).values({
      userId: staff.id,
      tokenHash: hashSessionToken(staffToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    await db.insert(memberships).values({
      organizationId: organizationAId,
      userId: staff.id,
      role: "staff",
      status: "active",
    });

    const cookie = `${env.SESSION_COOKIE_NAME}=${staffToken}`;
    const origin = env.CLIENT_URL;
    const staffProducts = await request(app)
      .get("/api/v1/products")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId);
    expect(staffProducts.status).toBe(200);

    const staffMovements = await request(app)
      .get(`/api/v1/products/${productAId}/movements`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId);
    expect(staffMovements.status).toBe(200);

    const createProductAttempt = await request(app)
      .post("/api/v1/products")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({
        name: "Staff Restricted Product",
        sku: `STAFF-${randomUUID().slice(0, 8)}`,
        sellingPriceMinor: 1000,
        openingQuantity: 1,
        reorderLevel: 0,
      });
    expect(createProductAttempt.status).toBe(403);

    const editProductAttempt = await request(app)
      .patch(`/api/v1/products/${productAId}`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({ name: "Staff Restricted Edit" });
    expect(editProductAttempt.status).toBe(403);

    const adjustmentAttempt = await request(app)
      .post(`/api/v1/products/${productAId}/adjustments`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({ quantityDelta: 1, reason: "Staff permission test" });
    expect(adjustmentAttempt.status).toBe(403);

    const checkout = await request(app)
      .post("/api/v1/sales")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({ items: [{ productId: productAId, quantity: 1 }] });
    expect(checkout.status).toBe(201);

    const [suspendedMembership] = await db
      .update(memberships)
      .set({ status: "suspended" })
      .where(
        and(
          eq(memberships.organizationId, organizationAId),
          eq(memberships.userId, staff.id),
        ),
      )
      .returning({ id: memberships.id });
    expect(suspendedMembership).toBeDefined();

    const revokedShopRead = await request(app)
      .get("/api/v1/products")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId);
    expect(revokedShopRead.status).toBe(403);

    const revokedCheckout = await request(app)
      .post("/api/v1/sales")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({ items: [{ productId: productAId, quantity: 1 }] });
    expect(revokedCheckout.status).toBe(403);
  });

  it("rejects an otherwise valid session after its account is deactivated", async () => {
    const [inactiveUser] = await db
      .insert(users)
      .values({
        emailNormalized: `inactive-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Inactive",
        lastName: "Account",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: users.id });

    if (!inactiveUser) {
      throw new Error("Could not create inactive integration user.");
    }

    const token = createSessionToken();
    await db.insert(sessions).values({
      userId: inactiveUser.id,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const cookie = `${env.SESSION_COOKIE_NAME}=${token}`;

    const beforeDeactivation = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookie);
    expect(beforeDeactivation.status).toBe(200);

    await db
      .update(users)
      .set({ isActive: false })
      .where(eq(users.id, inactiveUser.id));

    const afterDeactivation = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookie);
    expect(afterDeactivation.status).toBe(401);

    await db.delete(users).where(eq(users.id, inactiveUser.id));
  });

  it("requires email verification before login and rotates an existing session", async () => {
    const email = `rotation-${randomUUID()}@example.test`;
    const password = "Strong-Integration-Password-42!";
    const origin = env.CLIENT_URL;

    const registration = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", origin)
      .send({
        email,
        password,
        firstName: "Session",
        lastName: "Rotation",
      });
    expect(registration.status).toBe(201);
    expect(registration.headers["set-cookie"]).toBeUndefined();

    const userId = registration.body.user.id as string;
    const unverifiedLogin = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", origin)
      .send({ email, password });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.message).toContain("verify your email");

    await db
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, userId));

    const originalToken = createSessionToken();
    await db.insert(sessions).values({
      userId,
      tokenHash: hashSessionToken(originalToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const originalCookie = `${env.SESSION_COOKIE_NAME}=${originalToken}`;

    const login = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", origin)
      .set("Cookie", originalCookie)
      .send({ email, password });
    expect(login.status).toBe(200);

    const rotatedCookie = login.headers["set-cookie"]?.[0]?.split(";")[0];
    if (!rotatedCookie) {
      throw new Error("Login did not issue a rotated session cookie.");
    }
    expect(rotatedCookie).not.toBe(originalCookie);

    const previousSession = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", originalCookie);
    expect(previousSession.status).toBe(401);

    const currentSession = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", rotatedCookie);
    expect(currentSession.status).toBe(200);
    expect(currentSession.body.user.id).toBe(userId);

    await db.delete(users).where(eq(users.id, userId));
  });

  it("uses the same login error for unknown, wrong-password, and inactive accounts", async () => {
    const email = `account-check-${randomUUID()}@example.test`;
    const password = "Strong-Integration-Password-42!";
    const origin = env.CLIENT_URL;
    // Keep this test independent from other auth requests sharing the test runner IP.
    const testClientIp = "198.51.100.163";
    const registration = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", origin)
      .set("X-Forwarded-For", testClientIp)
      .send({
        email,
        password,
        firstName: "Account",
        lastName: "Check",
      });
    expect(registration.status).toBe(201);

    const userId = registration.body.user.id as string;
    const resumedRegistration = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", origin)
      .set("X-Forwarded-For", testClientIp)
      .send({
        email,
        password,
        firstName: "Updated",
        lastName: "Account",
      });
    expect(resumedRegistration.status).toBe(201);
    expect(resumedRegistration.body.user.id).toBe(userId);

    await db
      .update(users)
      .set({ emailVerifiedAt: new Date() })
      .where(eq(users.id, userId));

    const duplicateVerifiedRegistration = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", origin)
      .set("X-Forwarded-For", testClientIp)
      .send({
        email,
        password,
        firstName: "Account",
        lastName: "Check",
      });
    expect(duplicateVerifiedRegistration.status).toBe(409);

    const wrongPassword = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", origin)
      .set("X-Forwarded-For", testClientIp)
      .send({ email, password: "Wrong-Integration-Password-42!" });
    const unknownAccount = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", origin)
      .set("X-Forwarded-For", testClientIp)
      .send({ email: `missing-${randomUUID()}@example.test`, password });

    expect(wrongPassword.status).toBe(401);
    expect(unknownAccount.status).toBe(401);
    expect(wrongPassword.body.message).toBe("Invalid email or password.");
    expect(unknownAccount.body.message).toBe(wrongPassword.body.message);

    await db.update(users).set({ isActive: false }).where(eq(users.id, userId));

    const inactiveAccount = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", origin)
      .set("X-Forwarded-For", testClientIp)
      .send({ email, password });
    expect(inactiveAccount.status).toBe(401);
    expect(inactiveAccount.body.message).toBe(wrongPassword.body.message);

    await db.delete(users).where(eq(users.id, userId));
  });

  it("rejects duplicate product SKUs within the same shop", async () => {
    const sku = `DUPLICATE-${randomUUID().slice(0, 8)}`.toUpperCase();
    const cookie = `${env.SESSION_COOKIE_NAME}=${sessionToken}`;
    const origin = env.CLIENT_URL;
    const input = {
      name: "Duplicate SKU Integration Product",
      sku,
      sellingPriceMinor: 1200,
      openingQuantity: 2,
      reorderLevel: 1,
    };

    const created = await request(app)
      .post("/api/v1/products")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send(input);
    expect(created.status).toBe(201);

    const duplicate = await request(app)
      .post("/api/v1/products")
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send(input);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe(
      "That SKU is already used by another product in this shop.",
    );

    const matchingProducts = (
      await listProducts(organizationAId, listQuery)
    ).products.filter((product) => product.sku === sku);
    expect(matchingProducts).toHaveLength(1);
  });

  it("returns a conflict when creating a shop with an existing slug", async () => {
    const slug = `duplicate-shop-${randomUUID()}`;
    const cookie = `${env.SESSION_COOKIE_NAME}=${sessionToken}`;
    const origin = env.CLIENT_URL;
    const input = {
      name: "Duplicate Slug Integration Shop",
      slug,
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
    };

    const created = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookie)
      .set("Origin", origin)
      .send(input);
    expect(created.status).toBe(201);

    const organizationId = created.body.organization.id as string;
    const duplicate = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookie)
      .set("Origin", origin)
      .send(input);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toContain("already in use");

    const matchingOrganizations = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.slug, slug));
    expect(matchingOrganizations).toHaveLength(1);

    await db
      .delete(memberships)
      .where(eq(memberships.organizationId, organizationId));
    await db.delete(organizations).where(eq(organizations.id, organizationId));
  });

  it("updates product details without changing stock or crossing shop boundaries", async () => {
    const before = (
      await listProducts(organizationAId, listQuery)
    ).products.find((product) => product.id === productAId);
    if (!before) throw new Error("Integration product fixture is missing.");

    const cookie = `${env.SESSION_COOKIE_NAME}=${sessionToken}`;
    const origin = env.CLIENT_URL;
    const updated = await request(app)
      .patch(`/api/v1/products/${productAId}`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({
        name: "Updated Integration Widget",
        sellingPriceMinor: 2750,
        reorderLevel: 5,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.product).toMatchObject({
      id: productAId,
      name: "Updated Integration Widget",
      sellingPriceMinor: 2750,
      reorderLevel: 5,
      onHandQuantity: before.onHandQuantity,
    });

    const crossShopEdit = await request(app)
      .patch(`/api/v1/products/${productAId}`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationBId)
      .set("Origin", origin)
      .send({ name: "Cross-Shop Edit Attempt" });
    expect(crossShopEdit.status).toBe(404);

    const conflictingSku = [
      "EDIT-CONFLICT",
      randomUUID().slice(0, 8).toUpperCase(),
    ].join("-");
    await createProduct(organizationAId, userId, {
      name: "Existing SKU Product",
      sku: conflictingSku,
      description: null,
      sellingPriceMinor: 1000,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 0,
      reorderLevel: 0,
    });

    const skuConflict = await request(app)
      .patch(`/api/v1/products/${productAId}`)
      .set("Cookie", cookie)
      .set("X-Organization-Id", organizationAId)
      .set("Origin", origin)
      .send({ sku: conflictingSku });
    expect(skuConflict.status).toBe(409);

    const [afterConflict] = (
      await listProducts(organizationAId, listQuery)
    ).products.filter((product) => product.id === productAId);
    expect(afterConflict.sku).not.toBe(conflictingSku);
  });

  it("rejects checkout of an archived product without writing a sale", async () => {
    const product = await createProduct(organizationAId, userId, {
      name: "Archived Checkout Product",
      sku: `ARCHIVED-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: 1200,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 4,
      reorderLevel: 0,
    });
    const salesBefore = await listSales(organizationAId);
    const movementsBefore = await listProductMovements(
      organizationAId,
      product.id,
    );

    await db
      .update(products)
      .set({ isActive: false })
      .where(eq(products.id, product.id));

    await expect(
      createSale(organizationAId, userId, {
        items: [{ productId: product.id, quantity: 1 }],
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(await listSales(organizationAId)).toHaveLength(salesBefore.length);
    const movementsAfter = await db
      .select({ id: stockMovements.id })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.organizationId, organizationAId),
          eq(stockMovements.productId, product.id),
        ),
      );
    expect(movementsAfter).toHaveLength(movementsBefore.length);
    const [archivedProduct] = await db
      .select({ onHandQuantity: products.onHandQuantity })
      .from(products)
      .where(eq(products.id, product.id));
    expect(archivedProduct?.onHandQuantity).toBe(4);
  });

  it("rejects unsafe monetary line totals and rolls back checkout writes", async () => {
    const product = await createProduct(organizationAId, userId, {
      name: "Maximum Price Checkout Product",
      sku: `MAX-PRICE-${randomUUID().slice(0, 8)}`,
      description: null,
      sellingPriceMinor: Number.MAX_SAFE_INTEGER,
      costPriceMinor: null,
      unit: "each",
      openingQuantity: 3,
      reorderLevel: 0,
    });
    const salesBefore = await listSales(organizationAId);
    const movementsBefore = await listProductMovements(
      organizationAId,
      product.id,
    );

    await expect(
      createSale(organizationAId, userId, {
        items: [{ productId: product.id, quantity: 2 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(await listSales(organizationAId)).toHaveLength(salesBefore.length);
    expect(
      await listProductMovements(organizationAId, product.id),
    ).toHaveLength(movementsBefore.length);
    const [unchangedProduct] = await db
      .select({ onHandQuantity: products.onHandQuantity })
      .from(products)
      .where(eq(products.id, product.id));
    expect(unchangedProduct?.onHandQuantity).toBe(3);
  });
});
