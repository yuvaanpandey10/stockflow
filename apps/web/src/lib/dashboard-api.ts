import { ProductApiError } from "./product-api";

export type DashboardSale = {
  id: string;
  totalMinor: number;
  currencyCode: string;
  createdAt: string;
  createdByFirstName: string;
  createdByLastName: string;
};

export type DashboardData = {
  summary: {
    productCount: number;
    lowStockCount: number;
    todaySalesMinor: number;
    todaySaleCount: number;
  };
  salesTrend: Array<{ date: string; totalMinor: number; saleCount: number }>;
  recentSales: DashboardSale[];
  currencyCode: string | null;
  range: { start: string; end: string };
};

export const dashboardApi = {
  async get(organizationId: string): Promise<DashboardData> {
    let response: Response;
    try {
      response = await fetch("/api/v1/dashboard", {
        headers: { "X-Organization-Id": organizationId },
        credentials: "include",
      });
    } catch {
      throw new ProductApiError(
        "Unable to reach StockFlow. Check your connection and try again.",
        0,
      );
    }

    const payload = (await response.json().catch(() => null)) as {
      message?: unknown;
      dashboard?: DashboardData;
    } | null;

    if (!response.ok || !payload?.dashboard) {
      throw new ProductApiError(
        typeof payload?.message === "string"
          ? payload.message
          : "Unable to load dashboard metrics.",
        response.status,
      );
    }

    return payload.dashboard;
  },
};
