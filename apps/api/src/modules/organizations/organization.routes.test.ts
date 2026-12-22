import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { AppError } from "../../utils/app-error.js";

const authState = vi.hoisted(() => ({ authenticated: true }));

vi.mock("../auth/auth.middleware.js", () => ({
  requireAuthentication: (req: any, res: any, next: any) => {
    if (!authState.authenticated) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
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

vi.mock("./organization.service.js", () => ({
  createOrganization: vi.fn(),
  listUserOrganizations: vi.fn(),
}));

import app from "../../app.js";
import {
  createOrganization,
  listUserOrganizations,
} from "./organization.service.js";

describe("organization routes", () => {
  beforeEach(() => {
    authState.authenticated = true;
    vi.clearAllMocks();
  });

  it("requires authentication to list shops", async () => {
    authState.authenticated = false;

    const response = await request(app).get("/api/v1/organizations");

    expect(response.status).toBe(401);
    expect(listUserOrganizations).not.toHaveBeenCalled();
  });

  it("requires authentication to create a shop", async () => {
    authState.authenticated = false;

    const response = await request(app)
      .post("/api/v1/organizations")
      .send({ name: "My Shop", slug: "my-shop" });

    expect(response.status).toBe(401);
    expect(createOrganization).not.toHaveBeenCalled();
  });

  it("validates shop details before calling the service", async () => {
    const response = await request(app)
      .post("/api/v1/organizations")
      .send({
        name: "A",
        slug: "Invalid Slug!",
        currencyCode: "US",
        timezone: "Not/A-Timezone",
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(createOrganization).not.toHaveBeenCalled();
  });

  it("creates a shop for the authenticated user and returns owner membership", async () => {
    vi.mocked(createOrganization).mockResolvedValue({
      id: "organization-1",
      name: "My Shop",
      slug: "my-shop",
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      role: "owner",
      status: "active",
    });

    const response = await request(app)
      .post("/api/v1/organizations")
      .send({
        name: "My Shop",
        slug: "my-shop",
        currencyCode: "npr",
        timezone: "Asia/Kathmandu",
      });

    expect(response.status).toBe(201);
    expect(response.body.organization.role).toBe("owner");
    expect(createOrganization).toHaveBeenCalledWith("user-1", {
      name: "My Shop",
      slug: "my-shop",
      currencyCode: "NPR",
      timezone: "Asia/Kathmandu",
    });
  });

  it("returns a safe conflict response when a slug is already taken", async () => {
    vi.mocked(createOrganization).mockRejectedValue(
      new AppError(
        "That shop URL is already in use. Choose another one.",
        409,
      ),
    );

    const response = await request(app)
      .post("/api/v1/organizations")
      .send({ name: "My Shop", slug: "my-shop" });

    expect(response.status).toBe(409);
    expect(response.body.message).toContain("already in use");
  });

  it("lists only organizations returned for the authenticated user", async () => {
    vi.mocked(listUserOrganizations).mockResolvedValue([
      {
        id: "organization-1",
        name: "My Shop",
        slug: "my-shop",
        currencyCode: "NPR",
        timezone: "Asia/Kathmandu",
        role: "owner",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);

    const response = await request(app).get("/api/v1/organizations");

    expect(response.status).toBe(200);
    expect(listUserOrganizations).toHaveBeenCalledWith("user-1");
    expect(response.body.organizations).toHaveLength(1);
    expect(response.body.organizations[0].role).toBe("owner");
  });
});
