import { ApiClientError, apiRequest } from "../../../lib/api-client";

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
    const payload = await apiRequest<{
      activities?: ActivityItem[];
      message?: string;
    }>("/api/v1/activity", { organizationId });

    if (!payload.activities) {
      throw new ApiClientError(
        payload.message ?? "Unable to load activity.",
        502,
      );
    }

    return payload.activities;
  },
};
