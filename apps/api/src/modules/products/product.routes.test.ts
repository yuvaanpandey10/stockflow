import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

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

vi.mock("./product.service.js", () => ({
  archiveProduct: vi.fn(),
  createProduct: vi.fn(),
  listProducts: vi.fn(),
  getProduct: vi.fn(),
}));

import app from "../../app.js";
import {
  archiveProduct,
  createProduct,
  listProducts,
  getProduct,
} from "./product.service.js";

const post = (path: string) =>
  request(app).post(path).set("Origin", "http://localhost:5173");

describe("product routes", () => {
  beforeEach(() => {
    authState.authenticated = true;
    authState.authorized = true;
    authState.role = "owner";
    vi.clearAllMocks();
  });

  it("requires authentication", async () => {
    authState.authenticated = false;
    const response = await request(app).get("/api/v1/products");
    expect(response.status).toBe(401);
    expect(listProducts).not.toHaveBeenCalled();
  });

  it("requires verified shop membership", async () => {
    authState.authorized = false;
    const response = await request(app).get("/api/v1/products");
    expect(response.status).toBe(403);
    expect(listProducts).not.toHaveBeenCalled();
  });

  it("denies staff from creating products", async () => {
    authState.role = "staff";

    const response = await post("/api/v1/products").send({
      name: "Green Tea",
      sellingPriceMinor: 12500,
      openingQuantity: 8,
      reorderLevel: 2,
    });

    expect(response.status).toBe(403);
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("validates product input before creating", async () => {
    const response = await post("/api/v1/products").send({
      name: " ",
      sellingPriceMinor: -10,
    });
    expect(response.status).toBe(400);
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("allows staff to view products for the active shop", async () => {
    authState.role = "staff";
    vi.mocked(listProducts).mockResolvedValue({
      products: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    });
    const response = await request(app).get("/api/v1/products");
    expect(response.status).toBe(200);
    expect(listProducts).toHaveBeenCalledWith("organization-1", {
      page: 1,
      pageSize: 20,
      search: "",
      sortBy: "name",
      sortDirection: "asc",
    });
    expect(response.body.products).toEqual([]);
    expect(response.body.pagination.total).toBe(0);
  });

  it("allows shop members to view a product from the active shop", async () => {
    const productId = "00000000-0000-4000-8000-000000000001";
    const product = {
      id: productId,
      name: "Green Tea",
      sku: "GT-01",
      sellingPriceMinor: 12500,
      onHandQuantity: 8,
      reorderLevel: 2,
      isActive: true,
    };
    authState.role = "staff";
    vi.mocked(getProduct).mockResolvedValue(product as any);

    const response = await request(app).get(`/api/v1/products/${productId}`);

    expect(response.status).toBe(200);
    expect(getProduct).toHaveBeenCalledWith("organization-1", productId);
    expect(response.body.product).toEqual(product);
  });

  it("rejects invalid product identifiers before looking up a product", async () => {
    const response = await request(app).get("/api/v1/products/not-a-uuid");

    expect(response.status).toBe(400);
    expect(getProduct).not.toHaveBeenCalled();
  });

  it("validates product listing filters before querying", async () => {
    const response = await request(app).get(
      "/api/v1/products?page=0&pageSize=1000&sortBy=unsafe",
    );
    expect(response.status).toBe(400);
    expect(listProducts).not.toHaveBeenCalled();
  });

  it("passes validated search, pagination, and sorting to the service", async () => {
    vi.mocked(listProducts).mockResolvedValue({
      products: [],
      pagination: { page: 2, pageSize: 10, total: 0, totalPages: 0 },
    });
    const response = await request(app).get(
      "/api/v1/products?page=2&pageSize=10&search=green%20tea&sortBy=price&sortDirection=desc&stockStatus=low&categoryId=00000000-0000-4000-8000-000000000001",
    );
    expect(response.status).toBe(200);
    expect(listProducts).toHaveBeenCalledWith("organization-1", {
      page: 2,
      pageSize: 10,
      search: "green tea",
      sortBy: "price",
      sortDirection: "desc",
      stockStatus: "low",
      categoryId: "00000000-0000-4000-8000-000000000001",
    });
    expect(response.body.pagination.page).toBe(2);
  });

  it("denies staff from archiving products", async () => {
    authState.role = "staff";
    const response = await post("/api/v1/products/product-1/archive");
    expect(response.status).toBe(403);
    expect(archiveProduct).not.toHaveBeenCalled();
  });

  it("archives a product within the active shop", async () => {
    const productId = "00000000-0000-4000-8000-000000000001";
    vi.mocked(archiveProduct).mockResolvedValue({
      id: productId,
      isActive: false,
    });
    const response = await post(`/api/v1/products/${productId}/archive`);
    expect(response.status).toBe(200);
    expect(archiveProduct).toHaveBeenCalledWith("organization-1", productId);
    expect(response.body.product).toEqual({
      id: productId,
      isActive: false,
    });
  });

  it("rejects an invalid product identifier before archiving", async () => {
    const response = await post("/api/v1/products/not-a-uuid/archive");
    expect(response.status).toBe(400);
    expect(archiveProduct).not.toHaveBeenCalled();
  });

  it("creates a product for the verified shop and signed-in user", async () => {
    vi.mocked(createProduct).mockResolvedValue({
      id: "product-1",
      name: "Green Tea",
      sku: "GT-01",
      sellingPriceMinor: 12500,
      onHandQuantity: 8,
      reorderLevel: 2,
      isActive: true,
    } as any);

    const response = await post("/api/v1/products").send({
      name: "Green Tea",
      sku: "gt-01",
      sellingPriceMinor: 12500,
      openingQuantity: 8,
      reorderLevel: 2,
    });

    expect(response.status).toBe(201);
    expect(createProduct).toHaveBeenCalledWith("organization-1", "user-1", {
      name: "Green Tea",
      sku: "GT-01",
      description: null,
      sellingPriceMinor: 12500,
      unit: "each",
      openingQuantity: 8,
      reorderLevel: 2,
    });
  });
});
