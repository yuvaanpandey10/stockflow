import { apiUrl } from "./api-url";
import type {
  CreateProductRequest,
  ProductDto,
  StockMovementDto,
  UpdateProductRequest,
} from "@stockflow/contracts";

export type ProductListPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type ProductListResult = {
  products: Product[];
  pagination: ProductListPagination;
};

export type Product = ProductDto;
export type CreateProductInput = CreateProductRequest;
export type UpdateProductInput = UpdateProductRequest;

export class ProductApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ProductApiError";
  }
}

async function request<T>(
  path: string,
  organizationId: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Organization-Id", organizationId);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(apiUrl(`/api/v1/products${path}`), {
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
    errors?: unknown;
  } | null;

  if (!response.ok) {
    const fieldErrors =
      payload?.errors &&
      typeof payload.errors === "object" &&
      !Array.isArray(payload.errors)
        ? (payload.errors as Record<string, string[]>)
        : {};

    throw new ProductApiError(
      typeof payload?.message === "string"
        ? payload.message
        : "Something went wrong. Please try again.",
      response.status,
      fieldErrors,
    );
  }

  return payload as T;
}

export type StockMovement = StockMovementDto;

export type AdjustStockInput = { quantityDelta: number; reason: string };
export type ReceiveStockInput = { quantity: number; reason: string };
export type StockOutInput = { quantity: number; reason: string };
export type StockMovementListResult = {
  movements: Array<
    StockMovement & {
      productId: string;
      productName: string;
      sku: string | null;
      unit: string;
    }
  >;
  pagination: ProductListPagination;
};
export type AdjustedProduct = Pick<
  Product,
  "id" | "name" | "onHandQuantity" | "reorderLevel"
>;

function getCloudinaryUploadUrl(cloudName: string): URL {
  if (!/^[a-z0-9_-]+$/i.test(cloudName)) {
    throw new ProductApiError(
      "Cloudinary returned an invalid upload configuration.",
      502,
    );
  }
  const url = new URL(
    `/v1_1/${cloudName}/image/upload`,
    "https://api.cloudinary.com",
  );
  if (url.origin !== "https://api.cloudinary.com") {
    throw new ProductApiError(
      "Cloudinary returned an invalid upload configuration.",
      502,
    );
  }
  return url;
}

export const productApi = {
  async list(
    organizationId: string,
    options: {
      page?: number;
      pageSize?: number;
      search?: string;
      stockStatus?: "all" | "low" | "in-stock";
      categoryId?: string;
      sortBy?: "name" | "sku" | "price" | "stock" | "createdAt";
      sortDirection?: "asc" | "desc";
    } = {},
  ): Promise<ProductListResult> {
    const params = new URLSearchParams({
      page: String(options.page ?? 1),
      pageSize: String(options.pageSize ?? 20),
    });
    if (options.search) params.set("search", options.search);
    if (options.stockStatus && options.stockStatus !== "all")
      params.set("stockStatus", options.stockStatus);
    if (options.categoryId) params.set("categoryId", options.categoryId);
    if (options.sortBy) params.set("sortBy", options.sortBy);
    if (options.sortDirection)
      params.set("sortDirection", options.sortDirection);
    const result = await request<{ success: boolean } & ProductListResult>(
      `?${params.toString()}`,
      organizationId,
    );
    return { products: result.products, pagination: result.pagination };
  },

  async listAll(organizationId: string): Promise<Product[]> {
    const firstPage = await productApi.list(organizationId, {
      page: 1,
      pageSize: 100,
    });
    const products = [...firstPage.products];
    for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
      const result = await productApi.list(organizationId, {
        page,
        pageSize: 100,
      });
      products.push(...result.products);
    }
    return products;
  },

  async uploadImage(
    organizationId: string,
    productId: string,
    file: File,
  ): Promise<string> {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      throw new ProductApiError("Choose a PNG, JPEG, or WebP image.", 400);
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new ProductApiError("Product images must be 5 MB or smaller.", 400);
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
    }>(`/${productId}/image-upload`, organizationId, {
      method: "POST",
      body: JSON.stringify({ contentType: file.type }),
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
      response = await fetch(getCloudinaryUploadUrl(result.upload.cloudName), {
        method: "POST",
        body: form,
      });
    } catch {
      throw new ProductApiError(
        "Unable to reach Cloudinary. Check your connection and try again.",
        0,
      );
    }
    const payload = (await response.json().catch(() => null)) as {
      secure_url?: string;
      error?: { message?: string };
    } | null;
    if (!response.ok || typeof payload?.secure_url !== "string") {
      throw new ProductApiError(
        payload?.error?.message ??
          "Cloudinary could not upload this product image.",
        response.status,
      );
    }
    return payload.secure_url;
  },

  async get(organizationId: string, productId: string): Promise<Product> {
    const result = await request<{ success: boolean; product: Product }>(
      `/${encodeURIComponent(productId)}`,
      organizationId,
    );
    return result.product;
  },

  async create(
    organizationId: string,
    input: CreateProductInput,
  ): Promise<Product> {
    const result = await request<{ success: boolean; product: Product }>(
      "",
      organizationId,
      { method: "POST", body: JSON.stringify(input) },
    );
    return result.product;
  },

  async update(
    organizationId: string,
    productId: string,
    input: UpdateProductInput,
  ): Promise<Product> {
    const result = await request<{ success: boolean; product: Product }>(
      `/${productId}`,
      organizationId,
      { method: "PATCH", body: JSON.stringify(input) },
    );
    return result.product;
  },

  async archive(organizationId: string, productId: string): Promise<void> {
    await request<{
      success: boolean;
      product: { id: string; isActive: boolean };
    }>(`/${productId}/archive`, organizationId, { method: "POST" });
  },

  async movements(
    organizationId: string,
    productId: string,
  ): Promise<StockMovement[]> {
    const result = await request<{
      success: boolean;
      movements: StockMovement[];
    }>(`/${productId}/movements`, organizationId);
    return result.movements;
  },

  async listMovements(
    organizationId: string,
    options: {
      page?: number;
      pageSize?: number;
      search?: string;
      type?: StockMovement["type"] | "all";
    } = {},
  ): Promise<StockMovementListResult> {
    const params = new URLSearchParams({
      page: String(options.page ?? 1),
      pageSize: String(options.pageSize ?? 25),
    });
    if (options.search) params.set("search", options.search);
    if (options.type && options.type !== "all") {
      params.set("type", options.type);
    }
    return request<StockMovementListResult & { success: boolean }>(
      `/movements?${params.toString()}`,
      organizationId,
    );
  },

  async receiveStock(
    organizationId: string,
    productId: string,
    input: ReceiveStockInput,
  ): Promise<AdjustedProduct> {
    const result = await request<{
      success: boolean;
      product: AdjustedProduct;
    }>(`/${productId}/receipts`, organizationId, {
      method: "POST",
      body: JSON.stringify(input),
    });
    return result.product;
  },

  async adjustStock(
    organizationId: string,
    productId: string,
    input: AdjustStockInput,
  ): Promise<AdjustedProduct> {
    const result = await request<{
      success: boolean;
      product: AdjustedProduct;
    }>(`/${productId}/adjustments`, organizationId, {
      method: "POST",
      body: JSON.stringify(input),
    });
    return result.product;
  },

  async stockOut(
    organizationId: string,
    productId: string,
    input: StockOutInput,
  ): Promise<AdjustedProduct> {
    const result = await request<{
      success: boolean;
      product: AdjustedProduct;
    }>(`/${productId}/stock-outs`, organizationId, {
      method: "POST",
      body: JSON.stringify(input),
    });
    return result.product;
  },
};
