import { apiRequest } from "./api-client";
import type { DashboardDataDto, DashboardSaleDto } from "@stockflow/contracts";

export type DashboardSale = DashboardSaleDto;
export type DashboardData = DashboardDataDto;

export const dashboardApi = {
  async get(organizationId: string): Promise<DashboardData> {
    const payload = await apiRequest<{
      dashboard?: DashboardData;
      message?: string;
    }>(
      "/api/v1/dashboard",
      { organizationId },
    );

    if (!payload.dashboard) {
      throw new Error(payload.message ?? "Unable to load dashboard metrics.");
    }

    return payload.dashboard;
  },
};
