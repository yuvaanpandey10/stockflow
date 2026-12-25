import { apiUrl } from "./api-url";
import type { DashboardDataDto, DashboardSaleDto } from "@stockflow/contracts";
import { ProductApiError } from "./product-api";

export type DashboardSale = DashboardSaleDto;
export type DashboardData = DashboardDataDto;

export const dashboardApi = {
  async get(organizationId: string): Promise<DashboardData> {
    let response: Response;
    try {
      response = await fetch(apiUrl("/api/v1/dashboard"), {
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
