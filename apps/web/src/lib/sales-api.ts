import { ProductApiError } from "./product-api";

export type SaleItem = {
  id: string;
  productId: string;
  productName: string;
  sku: string | null;
  unit: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
};

export type Sale = {
  id: string;
  currencyCode: string;
  totalMinor: number;
  status: "completed" | "cancelled";
  createdAt: string;
  createdByFirstName: string;
  createdByLastName: string;
  items: SaleItem[];
};

async function request<T>(
  path: string,
  organizationId: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Organization-Id", organizationId);
  if (init.body) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`/api/v1/sales${path}`, {
      ...init,
      headers,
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
    sales?: T;
    sale?: T;
    errors?: Record<string, string[]>;
  } | null;

  if (!response.ok) {
    throw new ProductApiError(
      typeof payload?.message === "string"
        ? payload.message
        : "Something went wrong. Please try again.",
      response.status,
      payload?.errors ?? {},
    );
  }

  return (payload?.sale ?? payload?.sales) as T;
}

export const salesApi = {
  list(organizationId: string) {
    return request<Sale[]>("", organizationId);
  },

  create(
    organizationId: string,
    items: Array<{ productId: string; quantity: number }>,
  ) {
    return request<Sale>("", organizationId, {
      method: "POST",
      body: JSON.stringify({ items }),
    });
  },

  cancel(organizationId: string, saleId: string) {
    return request<Sale>(`/${saleId}/cancel`, organizationId, {
      method: "POST",
    });
  },
};
