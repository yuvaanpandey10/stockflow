import { apiUrl } from "./api-url";
﻿export type Organization = {
  id: string;
  name: string;
  slug: string;
  currencyCode: string;
  timezone: string;
  role: "owner" | "admin" | "manager" | "staff";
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

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(apiUrl(`/api/v1/organizations${path}`), {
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
