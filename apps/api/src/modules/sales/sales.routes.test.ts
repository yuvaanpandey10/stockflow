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

vi.mock("./sales.service.js", () => ({
  cancelSale: vi.fn(),
  createSale: vi.fn(),
  getSale: vi.fn(),
  listSales: vi.fn(),
}));

import app from "../../app.js";
import {
  cancelSale,
  createSale,
  getSale,
  listSales,
} from "./sales.service.js";

const productId = "11111111-1111-4111-8111-111111111111";
const saleId = "22222222-2222-4222-8222-222222222222";

const post = (path: string) =>
  request(app).post(path).set("Origin", "http://localhost:5173");

describe("sales routes", () => {
  beforeEach(() => {
    authState.authenticated = true;
    authState.authorized = true;
    authState.role = "owner";
    vi.clearAllMocks();
  });

  it("requires authentication and verified shop membership", async () => {
    authState.authenticated = false;
    expect((await request(app).get("/api/v1/sales")).status).toBe(401);

    authState.authenticated = true;
    authState.authorized = false;
    expect((await request(app).get("/api/v1/sales")).status).toBe(403);
    expect(listSales).not.toHaveBeenCalled();
  });

  it("rejects empty carts and client-supplied prices", async () => {
    const empty = await post("/api/v1/sales").send({ items: [] });
    const tampered = await post("/api/v1/sales").send({
      items: [{ productId, quantity: 1, unitPriceMinor: 1 }],
    });

    expect(empty.status).toBe(400);
    expect(tampered.status).toBe(400);
    expect(createSale).not.toHaveBeenCalled();
  });

  it(
    "creates a sale using the authenticated shop and validated cart",
    async () => {
      vi.mocked(createSale).mockResolvedValue({
        id: saleId,
        currencyCode: "USD",
        totalMinor: 12500,
        items: [],
      } as any);
  
      const response = await post("/api/v1/sales").send({
        items: [{ productId, quantity: 2 }],
      });
  
      expect(response.status).toBe(201);
      expect(createSale).toHaveBeenCalledWith(
        "organization-1",
        "user-1",
        { items: [{ productId, quantity: 2 }] },
        undefined,
      );
    },
  );
  it("rejects an invalid idempotency key", async () => {
    const response = await post("/api/v1/sales")
      .set("Idempotency-Key", "contains spaces")
      .send({ items: [{ productId, quantity: 1 }] });
    expect(response.status).toBe(400);
    expect(createSale).not.toHaveBeenCalled();
  });

  it("passes an idempotency key to checkout", async () => {
    vi.mocked(createSale).mockResolvedValue({ id: saleId, items: [] } as any);
    const response = await post("/api/v1/sales")
      .set("Idempotency-Key", "checkout-attempt-123")
      .send({ items: [{ productId, quantity: 1 }] });
    expect(response.status).toBe(201);
    expect(createSale).toHaveBeenCalledWith(
      "organization-1",
      "user-1",
      { items: [{ productId, quantity: 1 }] },
      "checkout-attempt-123",
    );
  });

  it("allows staff to record sales", async () => {
    authState.role = "staff";
    vi.mocked(createSale).mockResolvedValue({
      id: saleId,
      currencyCode: "USD",
      totalMinor: 12500,
      items: [],
    } as any);

    const response = await post("/api/v1/sales").send({
      items: [{ productId, quantity: 1 }],
    });

    expect(response.status).toBe(201);
    expect(createSale).toHaveBeenCalledWith(
      "organization-1",
      "user-1",
      { items: [{ productId, quantity: 1 }] },
      undefined,
    );
  });

  it("allows only the owner to cancel a sale", async () => {
    authState.role = "staff";
    const denied = await post(`/api/v1/sales/${saleId}/cancel`);
    expect(denied.status).toBe(403);
    expect(cancelSale).not.toHaveBeenCalled();

    authState.role = "owner";
    vi.mocked(cancelSale).mockResolvedValue({
      id: saleId,
      status: "cancelled",
      items: [],
    } as any);
    const response = await post(`/api/v1/sales/${saleId}/cancel`);
    expect(response.status).toBe(200);
    expect(response.body.sale.status).toBe("cancelled");
    expect(cancelSale).toHaveBeenCalledWith(
      "organization-1",
      "user-1",
      saleId,
    );
  });

  it("rejects an invalid sale ID before cancellation", async () => {
    const response = await post("/api/v1/sales/not-a-uuid/cancel");
    expect(response.status).toBe(400);
    expect(cancelSale).not.toHaveBeenCalled();
  });

  it("lists and reads sales in the active shop", async () => {
    vi.mocked(listSales).mockResolvedValue([]);
    vi.mocked(getSale).mockResolvedValue({ id: saleId, items: [] } as any);

    const list = await request(app).get("/api/v1/sales");
    const detail = await request(app).get(`/api/v1/sales/${saleId}`);

    expect(list.status).toBe(200);
    expect(detail.status).toBe(200);
    expect(listSales).toHaveBeenCalledWith("organization-1");
    expect(getSale).toHaveBeenCalledWith("organization-1", saleId);
  });

  it("preserves insufficient-stock conflicts from checkout", async () => {
    vi.mocked(createSale).mockRejectedValue(
      new AppError("Not enough stock.", 409),
    );

    const response = await post("/api/v1/sales").send({
      items: [{ productId, quantity: 2 }],
    });

    expect(response.status).toBe(409);
  });
});
