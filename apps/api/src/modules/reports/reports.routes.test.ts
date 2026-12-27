import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const authState = vi.hoisted(() => ({ authenticated: true, authorized: true }));
vi.mock("../auth/auth.middleware.js", () => ({
  requireAuthentication: (req: any, res: any, next: any) => {
    if (!authState.authenticated)
      return res.status(401).json({ success: false });
    req.authUser = { id: "user-1" };
    next();
  },
}));
vi.mock("../organizations/organization-context.middleware.js", () => ({
  requireOrganizationMembership: (req: any, res: any, next: any) => {
    if (!authState.authorized) return res.status(403).json({ success: false });
    req.activeOrganization = { id: "organization-1", role: "owner" };
    next();
  },
}));
vi.mock("./reports.service.js", () => ({
  getShopReport: vi.fn(),
  salesReportCsv: vi.fn(() => '"Sale ID"\r\n'),
  salesReportPdf: vi.fn(() => Buffer.from("%PDF-1.4 test")),
}));
import app from "../../app.js";
import {
  getShopReport,
  salesReportCsv,
  salesReportPdf,
} from "./reports.service.js";

describe("shop reports routes", () => {
  beforeEach(() => {
    authState.authenticated = true;
    authState.authorized = true;
    vi.clearAllMocks();
  });

  it("requires authentication and shop membership", async () => {
    authState.authenticated = false;
    expect(
      (
        await request(app).get(
          "/api/v1/reports?startDate=2026-12-01&endDate=2026-12-22",
        )
      ).status,
    ).toBe(401);
    authState.authenticated = true;
    authState.authorized = false;
    expect(
      (
        await request(app).get(
          "/api/v1/reports?startDate=2026-12-01&endDate=2026-12-22",
        )
      ).status,
    ).toBe(403);
    expect(getShopReport).not.toHaveBeenCalled();
  });

  it("validates date ranges before querying", async () => {
    const response = await request(app).get(
      "/api/v1/reports?startDate=2026-12-22&endDate=2026-12-01",
    );
    expect(response.status).toBe(400);
    expect(getShopReport).not.toHaveBeenCalled();
  });

  it("returns the report for the active shop only", async () => {
    vi.mocked(getShopReport).mockResolvedValue({
      summary: { salesMinor: 1000, saleCount: 2, averageSaleMinor: 500 },
      dailySales: [],
      lowStockProducts: [],
      sales: [],
      range: { startDate: "2026-12-01", endDate: "2026-12-22" },
    } as any);
    const response = await request(app).get(
      "/api/v1/reports?startDate=2026-12-01&endDate=2026-12-22",
    );
    expect(response.status).toBe(200);
    expect(response.body.report.summary.saleCount).toBe(2);
    expect(getShopReport).toHaveBeenCalledWith("organization-1", {
      startDate: "2026-12-01",
      endDate: "2026-12-22",
    });
  });

  it("exports CSV for the same shop-scoped range", async () => {
    vi.mocked(getShopReport).mockResolvedValue({ sales: [] } as any);
    const response = await request(app).get(
      "/api/v1/reports/sales.csv?startDate=2026-12-01&endDate=2026-12-22",
    );
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("text/csv");
    expect(salesReportCsv).toHaveBeenCalledWith([]);
  });
  it("exports a PDF for the authenticated shop and selected date range", async () => {
    vi.mocked(getShopReport).mockResolvedValue({ sales: [] } as any);
    const response = await request(app).get(
      "/api/v1/reports/sales.pdf?startDate=2026-12-01&endDate=2026-12-22",
    );
    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toContain("application/pdf");
    expect(response.headers["content-disposition"]).toContain(
      "stockflow-report-",
    );
    expect(salesReportPdf).toHaveBeenCalledWith({ sales: [] });
  });
});
