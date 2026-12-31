import { apiRequest } from "../../../lib/api-client";
import type {
  CreateSaleRequest,
  SaleDto,
  SaleItemDto,
} from "@stockflow/contracts";

export type SaleItem = SaleItemDto;
export type Sale = SaleDto;

async function request<T>(
  path: string,
  organizationId: string,
  init: RequestInit = {},
): Promise<T> {
  const payload = await apiRequest<{
    sales?: T;
    sale?: T;
  }>(`/api/v1/sales${path}`, {
    ...init,
    organizationId,
  });

  return (payload.sale ?? payload.sales) as T;
}

export const salesApi = {
  list(organizationId: string) {
    return request<Sale[]>(``, organizationId);
  },

  create(
    organizationId: string,
    items: CreateSaleRequest["items"],
    idempotencyKey: string,
  ) {
    return request<Sale>(``, organizationId, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ items }),
    });
  },

  cancel(organizationId: string, saleId: string) {
    return request<Sale>(`/${saleId}/cancel`, organizationId, {
      method: "POST",
    });
  },
};
