import { apiUrl } from "./api-url";
import { ProductApiError } from "./product-api";

export type ActivityItem = {
  id: string;
  kind: "sale" | "inventory";
  action: string;
  description: string;
  actor: string;
  createdAt: string;
  amountMinor?: number;
  currencyCode?: string;
};

export const activityApi = {
  async list(organizationId: string): Promise<ActivityItem[]> {
    let response: Response;
    try {
      response = await fetch(apiUrl("/api/v1/activity"), {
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
      activities?: ActivityItem[];
    } | null;
    if (!response.ok || !payload?.activities) {
      throw new ProductApiError(
        typeof payload?.message === "string"
          ? payload.message
          : "Unable to load activity.",
        response.status,
      );
    }
    return payload.activities;
  },
};
