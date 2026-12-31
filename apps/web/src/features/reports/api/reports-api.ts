import { apiRequest, apiRequestResponse } from "../../../lib/api-client";

export type ShopReport = {
  range: { startDate: string; endDate: string };
  summary: { salesMinor: number; saleCount: number; averageSaleMinor: number };
  dailySales: Array<{ date: string; totalMinor: number; saleCount: number }>;
  lowStockProducts: Array<{
    id: string;
    name: string;
    sku: string | null;
    onHandQuantity: number;
    reorderLevel: number;
    unit: string;
  }>;
};

export const reportsApi = {
  async get(
    organizationId: string,
    startDate: string,
    endDate: string,
  ): Promise<ShopReport> {
    const query = new URLSearchParams({ startDate, endDate });
    const payload = await apiRequest<{ report: ShopReport }>(
      `/api/v1/reports?${query}`,
      { organizationId },
    );
    return payload.report;
  },
  async exportSales(
    organizationId: string,
    startDate: string,
    endDate: string,
  ): Promise<Blob> {
    const query = new URLSearchParams({ startDate, endDate });
    const response = await apiRequestResponse(
      `/api/v1/reports/sales.csv?${query}`,
      { organizationId },
    );
    return response.blob();
  },
  async exportPdf(
    organizationId: string,
    startDate: string,
    endDate: string,
  ): Promise<Blob> {
    const query = new URLSearchParams({ startDate, endDate });
    const response = await apiRequestResponse(
      `/api/v1/reports/sales.pdf?${query}`,
      { organizationId },
    );
    return response.blob();
  },
};
