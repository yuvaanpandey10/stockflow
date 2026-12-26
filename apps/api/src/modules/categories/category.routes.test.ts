import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const authState = vi.hoisted(() => ({
  authenticated: true,
  authorized: true,
  role: "owner",
}));

vi.mock("../auth/auth.middleware.js", () => ({
  requireAuthentication: (req: any, res: any, next: any) => {
    if (!authState.authenticated)
      return res
        .status(401)
        .json({ success: false, message: "Authentication required." });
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
    if (!authState.authorized)
      return res
        .status(403)
        .json({ success: false, message: "Shop access denied." });
    req.activeOrganization = { id: "organization-1", role: authState.role };
    next();
  },
}));

vi.mock("./category.service.js", () => ({
  createCategory: vi.fn(),
  deleteCategory: vi.fn(),
  listCategories: vi.fn(),
  updateCategory: vi.fn(),
}));

import app from "../../app.js";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "./category.service.js";

const post = (path: string) =>
  request(app).post(path).set("Origin", "http://localhost:5173");
const patch = (path: string) =>
  request(app).patch(path).set("Origin", "http://localhost:5173");
const del = (path: string) =>
  request(app).delete(path).set("Origin", "http://localhost:5173");
const categoryId = "00000000-0000-4000-8000-000000000001";

describe("category routes", () => {
  beforeEach(() => {
    authState.authenticated = true;
    authState.authorized = true;
    authState.role = "owner";
    vi.clearAllMocks();
  });

  it("requires authenticated shop membership to list categories", async () => {
    authState.authorized = false;
    const response = await request(app).get("/api/v1/categories");
    expect(response.status).toBe(403);
    expect(listCategories).not.toHaveBeenCalled();
  });

  it("allows shop members to list categories only for the active shop", async () => {
    authState.role = "staff";
    vi.mocked(listCategories).mockResolvedValue([]);
    const response = await request(app).get("/api/v1/categories");
    expect(response.status).toBe(200);
    expect(listCategories).toHaveBeenCalledWith("organization-1");
  });

  it("denies staff from creating categories", async () => {
    authState.role = "staff";
    const response = await post("/api/v1/categories").send({
      name: "Beverages",
    });
    expect(response.status).toBe(403);
    expect(createCategory).not.toHaveBeenCalled();
  });

  it("creates a category for the active shop", async () => {
    vi.mocked(createCategory).mockResolvedValue({
      id: categoryId,
      name: "Beverages",
      description: null,
    } as any);
    const response = await post("/api/v1/categories").send({
      name: " Beverages ",
    });
    expect(response.status).toBe(201);
    expect(createCategory).toHaveBeenCalledWith("organization-1", {
      name: "Beverages",
      description: null,
    });
  });

  it("updates a category within the active shop", async () => {
    vi.mocked(updateCategory).mockResolvedValue({
      id: categoryId,
      name: "Drinks",
    } as any);
    const response = await patch(`/api/v1/categories/${categoryId}`).send({
      name: "Drinks",
    });
    expect(response.status).toBe(200);
    expect(updateCategory).toHaveBeenCalledWith("organization-1", categoryId, {
      name: "Drinks",
    });
  });

  it("denies staff from deleting categories", async () => {
    authState.role = "staff";
    const response = await del(`/api/v1/categories/${categoryId}`);
    expect(response.status).toBe(403);
    expect(deleteCategory).not.toHaveBeenCalled();
  });

  it("deletes a category scoped to the active shop", async () => {
    vi.mocked(deleteCategory).mockResolvedValue({ id: categoryId } as any);
    const response = await del(`/api/v1/categories/${categoryId}`);
    expect(response.status).toBe(200);
    expect(deleteCategory).toHaveBeenCalledWith("organization-1", categoryId);
  });
});
