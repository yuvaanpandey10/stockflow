import { apiRequest } from "../../../lib/api-client";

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
  return apiRequest<T>(`/api/v1/categories${path}`, {
    ...init,
    organizationId,
  });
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
