import { apiUrl } from "./api-url";
import { ProductApiError } from "./product-api";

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

async function request(organizationId: string, path: string) {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      headers: { "X-Organization-Id": organizationId },
      credentials: "include",
    });
  } catch {
    throw new ProductApiError(
      "Unable to reach StockFlow. Check your connection and try again.",
      0,
    );
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      message?: unknown;
    } | null;
    throw new ProductApiError(
      typeof payload?.message === "string"
        ? payload.message
        : "Unable to load report.",
      response.status,
    );
  }
  return response;
}

export const reportsApi = {
  async get(
    organizationId: string,
    startDate: string,
    endDate: string,
  ): Promise<ShopReport> {
    const query = new URLSearchParams({ startDate, endDate });
    const response = await request(organizationId, `/api/v1/reports?${query}`);
    const payload = (await response.json()) as { report: ShopReport };
    return payload.report;
  },
  async exportSales(
    organizationId: string,
    startDate: string,
    endDate: string,
  ): Promise<Blob> {
    const query = new URLSearchParams({ startDate, endDate });
    const response = await request(
      organizationId,
      `/api/v1/reports/sales.csv?${query}`,
    );
    return response.blob();
  },
  async exportPdf(
    organizationId: string,
    startDate: string,
    endDate: string,
  ): Promise<Blob> {
    const query = new URLSearchParams({ startDate, endDate });
    const response = await request(
      organizationId,
      `/api/v1/reports/sales.pdf?${query}`,
    );
    return response.blob();
  },
};
