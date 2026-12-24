import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || null);

export const createProductSchema = z.object({
  name: z.string().trim().min(2).max(180),
  sku: optionalText(80).transform((value) => value?.toUpperCase() ?? null),
  description: optionalText(1000),
  categoryId: z.string().uuid().nullable().optional(),
  sellingPriceMinor: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  costPriceMinor: z
    .number()
    .int()
    .min(0)
    .max(Number.MAX_SAFE_INTEGER)
    .nullable()
    .optional(),
  unit: z.string().trim().min(1).max(24).default("each"),
  openingQuantity: z.number().int().min(0).max(2_147_483_647).default(0),
  reorderLevel: z.number().int().min(0).max(2_147_483_647).default(0),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(180).optional(),
    sku: z
      .string()
      .trim()
      .max(80)
      .transform((value) => value.toUpperCase() || null)
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000)
      .transform((value) => value || null)
      .optional(),
    categoryId: z.string().uuid().nullable().optional(),
    sellingPriceMinor: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .optional(),
    costPriceMinor: z
      .number()
      .int()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .nullable()
      .optional(),
    unit: z.string().trim().min(1).max(24).optional(),
    reorderLevel: z.number().int().min(0).max(2_147_483_647).optional(),
  })
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    {
      message: "At least one product field must be provided.",
    },
  );

export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const listProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).default(""),
  stockStatus: z.enum(["all", "low", "in-stock"]).optional(),
  sortBy: z
    .enum(["name", "sku", "price", "stock", "createdAt"])
    .default("name"),
  sortDirection: z.enum(["asc", "desc"]).default("asc"),
});

export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
