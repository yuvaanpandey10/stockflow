import { apiUrl } from "./api-url";

export type Organization = {
  id: string;
  name: string;
  slug: string;
  currencyCode: string;
  timezone: string;
  role: "owner" | "staff";
  createdAt: string;
};

export type ShopSettings = Omit<Organization, "role"> & {
  businessEmail: string | null;
  businessPhone: string | null;
  website: string | null;
  logoUrl: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  countryCode: string | null;
  taxRegistrationNumber: string | null;
  taxRateBasisPoints: number;
  taxInclusive: boolean;
  invoicePrefix: string;
  receiptFooter: string | null;
  invoiceFooter: string | null;
};

export type UpdateShopSettingsInput = Omit<
  ShopSettings,
  "id" | "slug" | "role" | "createdAt"
>;

export type TeamMember = {
  id: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "owner" | "staff";
  status: "active" | "invited" | "suspended";
  createdAt: string;
};

export type TeamInvitation = {
  id: string;
  email: string;
  role: "staff";
  expiresAt: string;
  createdAt: string;
};

export type CreateOrganizationInput = {
  name: string;
  slug: string;
  currencyCode: string;
  timezone: string;
};

type ApiPayload<T> = {
  success?: boolean;
  message?: string;
  errors?: Record<string, string[]>;
} & T;

export class OrganizationApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "OrganizationApiError";
  }
}

const transientRetryDelays = [1500, 3000, 6000, 10000, 15000, 15000];

async function fetchWithTransientRetry(
  url: string,
  init: RequestInit,
): Promise<Response> {
  const retryableMethod = (init.method ?? "GET").toUpperCase() === "GET";
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url, init);
      if (
        !retryableMethod ||
        ![502, 503, 504].includes(response.status) ||
        attempt >= transientRetryDelays.length
      ) return response;
    } catch (error) {
      if (!retryableMethod || attempt >= transientRetryDelays.length) throw error;
    }
    await new Promise((resolve) =>
      setTimeout(resolve, transientRetryDelays[attempt]),
    );
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetchWithTransientRetry(apiUrl(`/api/v1/organizations${path}`), {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new OrganizationApiError(
      "Unable to reach StockFlow. Check your connection and try again.",
      0,
    );
  }

  const payload = (await response.json().catch(() => null)) as ApiPayload<
    Record<string, unknown>
  > | null;

  if (!response.ok) {
    throw new OrganizationApiError(
      typeof payload?.message === "string"
        ? payload.message
        : "Something went wrong. Please try again.",
      response.status,
      payload?.errors && typeof payload.errors === "object"
        ? payload.errors
        : {},
    );
  }

  return payload as T;
}

export const organizationApi = {
  async list(): Promise<Organization[]> {
    const result = await request<{
      success: boolean;
      organizations: Organization[];
    }>("/");

    return result.organizations;
  },

  async getSettings(organizationId: string): Promise<ShopSettings> {
    const result = await request<{ success: boolean; shop: ShopSettings }>(
      "/current",
      {
        headers: { "X-Organization-Id": organizationId },
      },
    );
    return result.shop;
  },

  async updateSettings(
    organizationId: string,
    input: UpdateShopSettingsInput,
  ): Promise<ShopSettings> {
    const result = await request<{ success: boolean; shop: ShopSettings }>(
      "/current",
      {
        method: "PATCH",
        headers: { "X-Organization-Id": organizationId },
        body: JSON.stringify(input),
      },
    );
    return result.shop;
  },

  async uploadLogo(organizationId: string, file: File): Promise<string> {
    const contentType = file.type as "image/png" | "image/jpeg" | "image/webp";
    if (!["image/png", "image/jpeg", "image/webp"].includes(contentType)) {
      throw new OrganizationApiError(
        "Choose a PNG, JPEG, or WebP image.",
        400,
      );
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new OrganizationApiError(
        "Logo images must be 5 MB or smaller.",
        400,
      );
    }

    const result = await request<{
      success: boolean;
      upload: {
        cloudName: string;
        apiKey: string;
        timestamp: number;
        assetFolder: string;
        publicId: string;
        signature: string;
      };
    }>("/current/logo-upload", {
      method: "POST",
      headers: { "X-Organization-Id": organizationId },
      body: JSON.stringify({ contentType }),
    });

    const form = new FormData();
    form.append("file", file);
    form.append("api_key", result.upload.apiKey);
    form.append("timestamp", String(result.upload.timestamp));
    form.append("asset_folder", result.upload.assetFolder);
    form.append("public_id", result.upload.publicId);
    form.append("signature", result.upload.signature);

    let response: Response;
    try {
      const uploadUrl = new URL(
        `/v1_1/${encodeURIComponent(result.upload.cloudName)}/image/upload`,
        "https://api.cloudinary.com",
      );
      response = await fetch(uploadUrl, {
        method: "POST",
        body: form,
      });
    } catch {
      throw new OrganizationApiError(
        "Unable to reach Cloudinary. Check your connection and try again.",
        0,
      );
    }

    const payload = (await response.json().catch(() => null)) as
      | {
          secure_url?: string;
          error?: { message?: string };
        }
      | null;
    if (!response.ok || typeof payload?.secure_url !== "string") {
      throw new OrganizationApiError(
        payload?.error?.message ?? "Cloudinary could not upload this logo.",
        response.status,
      );
    }
    return payload.secure_url;
  },

  async listMembers(organizationId: string): Promise<TeamMember[]> {
    const result = await request<{ success: boolean; members: TeamMember[] }>(
      "/current/members",
      {
        headers: { "X-Organization-Id": organizationId },
      },
    );
    return result.members;
  },

  async listInvitations(organizationId: string): Promise<TeamInvitation[]> {
    const result = await request<{
      success: boolean;
      invitations: TeamInvitation[];
    }>("/current/invitations", {
      headers: { "X-Organization-Id": organizationId },
    });
    return result.invitations;
  },

  async inviteMember(organizationId: string, email: string): Promise<void> {
    await request("/current/invitations", {
      method: "POST",
      headers: { "X-Organization-Id": organizationId },
      body: JSON.stringify({ email }),
    });
  },

  async resendInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<void> {
    await request(`/current/invitations/${invitationId}/resend`, {
      method: "POST",
      headers: { "X-Organization-Id": organizationId },
    });
  },

  async revokeInvitation(
    organizationId: string,
    invitationId: string,
  ): Promise<void> {
    await request(`/current/invitations/${invitationId}`, {
      method: "DELETE",
      headers: { "X-Organization-Id": organizationId },
    });
  },

  async updateMemberRole(
    organizationId: string,
    memberId: string,
    role: "owner" | "staff",
  ): Promise<void> {
    await request(`/current/members/${memberId}`, {
      method: "PATCH",
      headers: { "X-Organization-Id": organizationId },
      body: JSON.stringify({ role }),
    });
  },

  async removeMember(organizationId: string, memberId: string): Promise<void> {
    await request(`/current/members/${memberId}`, {
      method: "DELETE",
      headers: { "X-Organization-Id": organizationId },
    });
  },

  async deleteShop(organizationId: string, shopName: string): Promise<void> {
    await request(`/${organizationId}`, {
      method: "DELETE",
      body: JSON.stringify({ confirmation: "DELETE", shopName }),
    });
  },

  async create(input: CreateOrganizationInput): Promise<Organization> {
    const result = await request<{
      success: boolean;
      organization: Organization;
    }>("/", {
      method: "POST",
      body: JSON.stringify(input),
    });

    return result.organization;
  },
};
