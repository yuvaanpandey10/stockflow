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
