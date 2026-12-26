import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { AppError } from "../../utils/app-error.js";

const authState = vi.hoisted(() => ({
  authenticated: true,
  authorized: true,
  role: "owner",
}));

vi.mock("../auth/auth.middleware.js", () => ({
  requireAuthentication: (req: any, res: any, next: any) => {
    if (!authState.authenticated) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication required." });
    }
    req.authUser = {
      id: "user-1",
      email: "owner@example.com",
      firstName: "Shop",
      lastName: "Owner",
    };
    next();
  },
}));

vi.mock("../organizations/organization-context.middleware.js", () => ({
  requireOrganizationMembership: (req: any, res: any, next: any) => {
    if (!authState.authorized) {
      return res
        .status(403)
        .json({ success: false, message: "Shop access denied." });
    }
    req.activeOrganization = { id: "organization-1", role: authState.role };
    next();
  },
}));

vi.mock("./inventory.service.js", () => ({
  adjustProductStock: vi.fn(),
  receiveProductStock: vi.fn(),
  issueProductStock: vi.fn(),
  listProductMovements: vi.fn(),
  listStockMovements: vi.fn(),
}));

import app from "../../app.js";
import {
  adjustProductStock,
  receiveProductStock,
  issueProductStock,
  listProductMovements,
  listStockMovements,
} from "./inventory.service.js";

const post = (path: string) =>
  request(app).post(path).set("Origin", "http://localhost:5173");

describe("inventory routes", () => {
  beforeEach(() => {
    authState.authenticated = true;
    authState.authorized = true;
    authState.role = "owner";
    vi.clearAllMocks();
  });

  it("requires authentication for stock history", async () => {
    authState.authenticated = false;
    const response = await request(app).get(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/movements",
    );
    expect(response.status).toBe(401);
    expect(listProductMovements).not.toHaveBeenCalled();
  });

  it("requires active shop membership for adjustments", async () => {
    authState.authorized = false;
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments",
    ).send({
      quantityDelta: 4,
      reason: "Count correction",
    });
    expect(response.status).toBe(403);
    expect(adjustProductStock).not.toHaveBeenCalled();
  });

  it("denies staff from adjusting stock", async () => {
    authState.role = "staff";

    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments",
    ).send({
      quantityDelta: 4,
      reason: "Count correction",
    });

    expect(response.status).toBe(403);
    expect(adjustProductStock).not.toHaveBeenCalled();
  });

  it("rejects zero adjustments and missing reasons", async () => {
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments",
    ).send({
      quantityDelta: 0,
      reason: " ",
    });
    expect(response.status).toBe(400);
    expect(adjustProductStock).not.toHaveBeenCalled();
  });

  it("records a validated adjustment for the active shop and actor", async () => {
    vi.mocked(adjustProductStock).mockResolvedValue({
      product: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Tea",
        onHandQuantity: 12,
        reorderLevel: 2,
      },
      movement: {
        id: "movement-1",
        type: "adjustment",
        quantityDelta: 4,
        quantityAfter: 12,
        reason: "Count correction",
        createdAt: new Date(),
      },
    });
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments",
    ).send({
      quantityDelta: 4,
      reason: "Count correction",
    });
    expect(response.status).toBe(201);
    expect(adjustProductStock).toHaveBeenCalledWith(
      "organization-1",
      "11111111-1111-4111-8111-111111111111",
      "user-1",
      {
        quantityDelta: 4,
        reason: "Count correction",
      },
    );
  });

  it("requires an authorized shop member to record a receipt", async () => {
    authState.authorized = false;
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/receipts",
    ).send({ quantity: 5, reason: "Supplier delivery" });
    expect(response.status).toBe(403);
    expect(receiveProductStock).not.toHaveBeenCalled();
  });

  it("denies staff from recording stock receipts", async () => {
    authState.role = "staff";
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/receipts",
    ).send({ quantity: 5, reason: "Supplier delivery" });
    expect(response.status).toBe(403);
    expect(receiveProductStock).not.toHaveBeenCalled();
  });

  it("rejects zero receipts and missing reasons", async () => {
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/receipts",
    ).send({ quantity: 0, reason: " " });
    expect(response.status).toBe(400);
    expect(receiveProductStock).not.toHaveBeenCalled();
  });

  it("records a validated receipt for the active shop and actor", async () => {
    vi.mocked(receiveProductStock).mockResolvedValue({
      product: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Tea",
        onHandQuantity: 12,
        reorderLevel: 2,
      },
      movement: {
        id: "movement-2",
        type: "receipt",
        quantityDelta: 5,
        quantityAfter: 12,
        reason: "Supplier delivery",
        createdAt: new Date(),
      },
    });
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/receipts",
    ).send({ quantity: 5, reason: "Supplier delivery" });
    expect(response.status).toBe(201);
    expect(receiveProductStock).toHaveBeenCalledWith(
      "organization-1",
      "11111111-1111-4111-8111-111111111111",
      "user-1",
      { quantity: 5, reason: "Supplier delivery" },
    );
    expect(response.body.movement.type).toBe("receipt");
  });

  it("allows staff to view product movement history", async () => {
    authState.role = "staff";
    vi.mocked(listProductMovements).mockResolvedValue([]);
    const response = await request(app).get(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/movements",
    );
    expect(response.status).toBe(200);
    expect(listProductMovements).toHaveBeenCalledWith(
      "organization-1",
      "11111111-1111-4111-8111-111111111111",
    );
    expect(response.body.movements).toEqual([]);
  });

  it("denies staff from recording stock out", async () => {
    authState.role = "staff";
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/stock-outs",
    ).send({ quantity: 3, reason: "Damaged goods" });
    expect(response.status).toBe(403);
    expect(issueProductStock).not.toHaveBeenCalled();
  });

  it("validates positive stock-out quantities and reasons", async () => {
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/stock-outs",
    ).send({ quantity: 0, reason: " " });
    expect(response.status).toBe(400);
    expect(issueProductStock).not.toHaveBeenCalled();
  });

  it("records stock out for the active shop and signed-in user", async () => {
    vi.mocked(issueProductStock).mockResolvedValue({
      product: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Tea",
        onHandQuantity: 7,
        reorderLevel: 2,
      },
      movement: {
        id: "movement-out",
        type: "stock_out",
        quantityDelta: -3,
        quantityAfter: 7,
        reason: "Damaged goods",
        createdAt: new Date(),
      },
    });
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/stock-outs",
    ).send({ quantity: 3, reason: "Damaged goods" });
    expect(response.status).toBe(201);
    expect(issueProductStock).toHaveBeenCalledWith(
      "organization-1",
      "11111111-1111-4111-8111-111111111111",
      "user-1",
      { quantity: 3, reason: "Damaged goods" },
    );
    expect(response.body.movement.quantityDelta).toBe(-3);
  });

  it("lists paginated shop-wide movement history for staff", async () => {
    authState.role = "staff";
    vi.mocked(listStockMovements).mockResolvedValue({
      movements: [],
      pagination: { page: 2, pageSize: 10, total: 0, totalPages: 0 },
    });
    const response = await request(app).get(
      "/api/v1/products/movements?page=2&pageSize=10&search=tea&type=stock_out",
    );
    expect(response.status).toBe(200);
    expect(listStockMovements).toHaveBeenCalledWith("organization-1", {
      page: 2,
      pageSize: 10,
      search: "tea",
      type: "stock_out",
    });
    expect(response.body.movements).toEqual([]);
    expect(response.body.pagination.page).toBe(2);
  });

  it("preserves stock conflict errors from the service", async () => {
    vi.mocked(adjustProductStock).mockRejectedValue(
      new AppError("This adjustment would make stock negative.", 409),
    );
    const response = await post(
      "/api/v1/products/11111111-1111-4111-8111-111111111111/adjustments",
    ).send({
      quantityDelta: -100,
      reason: "Damaged stock",
    });
    expect(response.status).toBe(409);
  });
});
