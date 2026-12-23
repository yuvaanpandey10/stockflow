import { randomUUID } from "node:crypto";
import request from "supertest";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { env } from "../../config/env.js";
import app from "../../app.js";
import { closeDatabaseConnection, db } from "../../db/client.js";
import { categories } from "../../db/schema/categories.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizations } from "../../db/schema/organizations.js";
import { products } from "../../db/schema/products.js";
import { sessions } from "../../db/schema/sessions.js";
import { users } from "../../db/schema/users.js";
import { createSessionToken, hashSessionToken } from "../auth/session-token.js";
import { createOrganization } from "../organizations/organization.service.js";

const describeWithDatabase =
  process.env.RUN_DB_INTEGRATION === "true" ? describe : describe.skip;

describeWithDatabase("Category API integration", () => {
  let ownerId = "";
  let staffId = "";
  let ownerToken = "";
  let staffToken = "";
  let organizationAId = "";
  let organizationBId = "";

  const cookie = (token: string) => `${env.SESSION_COOKIE_NAME}=${token}`;
  const shop = (organizationId: string, token = ownerToken) =>
    request(app)
      .get("/api/v1/categories")
      .set("Cookie", cookie(token))
      .set("X-Organization-Id", organizationId);
  const mutation = (
    method: "post" | "patch" | "delete",
    path: string,
    organizationId: string,
    token = ownerToken,
  ) =>
    request(app)[method](path)
      .set("Cookie", cookie(token))
      .set("X-Organization-Id", organizationId)
      .set("Origin", env.CLIENT_URL);

  beforeAll(async () => {
    const [owner] = await db
      .insert(users)
      .values({
        emailNormalized: `category-owner-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Category",
        lastName: "Owner",
      })
      .returning({ id: users.id });
    const [staff] = await db
      .insert(users)
      .values({
        emailNormalized: `category-staff-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        firstName: "Category",
        lastName: "Staff",
      })
      .returning({ id: users.id });

    if (!owner || !staff) {
      throw new Error("Could not create category test users.");
    }
    ownerId = owner.id;
    staffId = staff.id;
    ownerToken = createSessionToken();
    staffToken = createSessionToken();

    await db.insert(sessions).values([
      {
        userId: ownerId,
        tokenHash: hashSessionToken(ownerToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
      {
        userId: staffId,
        tokenHash: hashSessionToken(staffToken),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    ]);

    const organizationA = await createOrganization(ownerId, {
      name: "Category Test Shop A",
      slug: `category-test-a-${randomUUID()}`,
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
    });
    const organizationB = await createOrganization(ownerId, {
      name: "Category Test Shop B",
      slug: `category-test-b-${randomUUID()}`,
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
    });
    organizationAId = organizationA.id;
    organizationBId = organizationB.id;

    await db.insert(memberships).values({
      organizationId: organizationAId,
      userId: staffId,
      role: "staff",
      status: "active",
    });
  }, 15000);

  afterAll(async () => {
    try {
      for (const organizationId of [organizationAId, organizationBId]) {
        if (!organizationId) continue;
        await db
          .delete(products)
          .where(eq(products.organizationId, organizationId));
        await db
          .delete(categories)
          .where(eq(categories.organizationId, organizationId));
        await db
          .delete(memberships)
          .where(eq(memberships.organizationId, organizationId));
        await db
          .delete(organizations)
          .where(eq(organizations.id, organizationId));
      }
      if (ownerId) await db.delete(users).where(eq(users.id, ownerId));
      if (staffId) await db.delete(users).where(eq(users.id, staffId));
    } finally {
      await closeDatabaseConnection();
    }
  }, 15000);

  it(
    "creates, lists, updates, and deletes categories within the selected shop",
    async () => {
    const created = await mutation(
      "post",
      "/api/v1/categories",
      organizationAId,
    ).send({ name: "  Hot   Drinks ", description: "Tea and coffee" });

    expect(created.status).toBe(201);
    expect(created.body.category).toMatchObject({
      name: "Hot Drinks",
      description: "Tea and coffee",
    });

    const categoryId = created.body.category.id as string;
    const shopAList = await shop(organizationAId);
    const shopBList = await shop(organizationBId);
    expect(shopAList.status).toBe(200);
    expect(shopAList.body.categories).toHaveLength(1);
    expect(shopAList.body.categories[0].id).toBe(categoryId);
    expect(shopBList.status).toBe(200);
    expect(shopBList.body.categories).toHaveLength(0);

    const updated = await mutation(
      "patch",
      `/api/v1/categories/${categoryId}`,
      organizationAId,
    ).send({ description: "Coffee, tea, and cocoa" });
    expect(updated.status).toBe(200);
    expect(updated.body.category.description).toBe("Coffee, tea, and cocoa");

    const renamed = await mutation(
      "patch",
      `/api/v1/categories/${categoryId}`,
      organizationAId,
    ).send({ name: "Hot Beverages" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.category.description).toBe("Coffee, tea, and cocoa");

    const duplicate = await mutation(
      "post",
      "/api/v1/categories",
      organizationAId,
    ).send({ name: "hot beverages" });
    expect(duplicate.status).toBe(409);

    const secondCategory = await mutation(
      "post",
      "/api/v1/categories",
      organizationAId,
    ).send({ name: "Cold Drinks" });
    expect(secondCategory.status).toBe(201);

    const duplicateRename = await mutation(
      "patch",
      `/api/v1/categories/${categoryId}`,
      organizationAId,
    ).send({ name: "cold drinks" });
    expect(duplicateRename.status).toBe(409);

    const invalid = await mutation(
      "post",
      "/api/v1/categories",
      organizationAId,
    ).send({ name: "   " });
    expect(invalid.status).toBe(400);

    const crossShopUpdate = await mutation(
      "patch",
      `/api/v1/categories/${categoryId}`,
      organizationBId,
    ).send({ name: "Not Your Category" });
    expect(crossShopUpdate.status).toBe(404);

    const deleted = await mutation(
      "delete",
      `/api/v1/categories/${categoryId}`,
      organizationAId,
    );
    expect(deleted.status).toBe(200);

    const missing = await mutation(
      "delete",
      `/api/v1/categories/${categoryId}`,
      organizationAId,
    );
    expect(missing.status).toBe(404);
  });

  it(
    "allows active staff to read categories but denies category mutations",
    async () => {
    const staffList = await shop(organizationAId, staffToken);
    expect(staffList.status).toBe(200);

    const denied = await mutation(
      "post",
      "/api/v1/categories",
      organizationAId,
      staffToken,
    ).send({ name: "Staff Category" });
    expect(denied.status).toBe(403);

    await db
      .update(memberships)
      .set({ status: "suspended" })
      .where(eq(memberships.userId, staffId));
    const suspendedStaffRead = await shop(organizationAId, staffToken);
    expect(suspendedStaffRead.status).toBe(403);
  });

  it(
    "supports product category assignment and protects referenced categories",
    async () => {
    const categoryA = await mutation(
      "post",
      "/api/v1/categories",
      organizationAId,
    ).send({ name: "Beverages" });
    const categoryB = await mutation(
      "post",
      "/api/v1/categories",
      organizationBId,
    ).send({ name: "Other Shop Category" });
    expect(categoryA.status).toBe(201);
    expect(categoryB.status).toBe(201);

    const categoryAId = categoryA.body.category.id as string;
    const categoryBId = categoryB.body.category.id as string;
    const invalidCategoryId = await mutation(
      "post",
      "/api/v1/products",
      organizationAId,
    ).send({
      name: "Invalid Category ID Product",
      sellingPriceMinor: 1000,
      categoryId: "not-a-uuid",
    });
    expect(invalidCategoryId.status).toBe(400);

    const crossShopProduct = await mutation(
      "post",
      "/api/v1/products",
      organizationAId,
    ).send({
      name: "Cross-Shop Category Product",
      sellingPriceMinor: 1000,
      categoryId: categoryBId,
    });
    expect(crossShopProduct.status).toBe(404);

    const createdProduct = await mutation(
      "post",
      "/api/v1/products",
      organizationAId,
    ).send({
      name: "Category Assigned Product",
      sellingPriceMinor: 1000,
      categoryId: categoryAId,
    });
    expect(createdProduct.status).toBe(201);
    const productId = createdProduct.body.product.id as string;
    expect(createdProduct.body.product.categoryId).toBe(categoryAId);

    const blockedDelete = await mutation(
      "delete",
      `/api/v1/categories/${categoryAId}`,
      organizationAId,
    );
    expect(blockedDelete.status).toBe(409);

    const unassigned = await mutation(
      "patch",
      `/api/v1/products/${productId}`,
      organizationAId,
    ).send({ categoryId: null });
    expect(unassigned.status).toBe(200);
    expect(unassigned.body.product.categoryId).toBeNull();

    const reassigned = await mutation(
      "patch",
      `/api/v1/products/${productId}`,
      organizationAId,
    ).send({ categoryId: categoryAId });
    expect(reassigned.status).toBe(200);

    const crossShopAssignment = await mutation(
      "patch",
      `/api/v1/products/${productId}`,
      organizationAId,
    ).send({ categoryId: categoryBId });
    expect(crossShopAssignment.status).toBe(404);

    const unassignAgain = await mutation(
      "patch",
      `/api/v1/products/${productId}`,
      organizationAId,
    ).send({ categoryId: null });
    expect(unassignAgain.status).toBe(200);

    const deleted = await mutation(
      "delete",
      `/api/v1/categories/${categoryAId}`,
      organizationAId,
    );
    expect(deleted.status).toBe(200);
  });
});
