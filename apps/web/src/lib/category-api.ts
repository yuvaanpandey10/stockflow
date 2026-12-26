import { apiUrl } from "./api-url";

export type Category = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
};

async function request<T>(
  organizationId: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Organization-Id", organizationId);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(apiUrl(`/api/v1/categories${path}`), {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error(
      "Unable to reach StockFlow. Check your connection and try again.",
    );
  }

  const payload = (await response.json().catch(() => null)) as {
    message?: unknown;
  } | null;
  if (!response.ok) {
    throw new Error(
      typeof payload?.message === "string"
        ? payload.message
        : "Something went wrong. Please try again.",
    );
  }
  return payload as T;
}

export const categoryApi = {
  async list(organizationId: string): Promise<Category[]> {
    const result = await request<{ categories: Category[] }>(
      organizationId,
      "",
    );
    return result.categories;
  },
  async create(
    organizationId: string,
    input: { name: string; description: string | null },
  ): Promise<Category> {
    const result = await request<{ category: Category }>(organizationId, "", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return result.category;
  },
  async update(
    organizationId: string,
    categoryId: string,
    input: { name: string; description: string | null },
  ): Promise<Category> {
    const result = await request<{ category: Category }>(
      organizationId,
      `/${categoryId}`,
      { method: "PATCH", body: JSON.stringify(input) },
    );
    return result.category;
  },
  async remove(organizationId: string, categoryId: string): Promise<void> {
    await request<{ success: boolean }>(organizationId, `/${categoryId}`, {
      method: "DELETE",
    });
  },
};
