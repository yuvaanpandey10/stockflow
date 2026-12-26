import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const authState = vi.hoisted(() => ({
  authenticated: true,
  authorized: true,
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
    req.activeOrganization = { id: "organization-1", role: "owner" };
    next();
  },
}));

vi.mock("./dashboard.service.js", () => ({
  getDashboardSummary: vi.fn(),
}));

import app from "../../app.js";
import { getDashboardSummary } from "./dashboard.service.js";

describe("dashboard routes", () => {
  beforeEach(() => {
    authState.authenticated = true;
    authState.authorized = true;
    vi.clearAllMocks();
  });

  it("requires authentication and verified shop membership", async () => {
    authState.authenticated = false;
    expect((await request(app).get("/api/v1/dashboard")).status).toBe(401);

    authState.authenticated = true;
    authState.authorized = false;
    expect((await request(app).get("/api/v1/dashboard")).status).toBe(403);
    expect(getDashboardSummary).not.toHaveBeenCalled();
  });

  it("returns dashboard metrics scoped to the active shop", async () => {
    vi.mocked(getDashboardSummary).mockResolvedValue({
      summary: {
        productCount: 12,
        lowStockCount: 2,
        todaySalesMinor: 4500,
        todaySaleCount: 3,
        stockValueMinor: 12000,
        productsWithoutCost: 1,
      },
      salesTrend: [],
      recentSales: [],
      lowStockProducts: [],
      recentActivity: [],
      currencyCode: "USD",
      timezone: "UTC",
      range: {
        start: "2026-12-16T00:00:00.000Z",
        end: "2026-12-23T00:00:00.000Z",
      },
    } as any);

    const response = await request(app).get("/api/v1/dashboard");
    expect(response.status).toBe(200);
    expect(response.body.dashboard.summary.productCount).toBe(12);
    expect(getDashboardSummary).toHaveBeenCalledWith("organization-1");
  });
});
