import { z } from "zod";

export const productIdSchema = z.string().uuid();

export const adjustStockSchema = z
  .object({
    quantityDelta: z
      .number()
      .int()
      .min(-2_147_483_647)
      .max(2_147_483_647)
      .refine((value) => value !== 0, "Quantity change cannot be zero."),
    reason: z.string().trim().min(1).max(240),
  })
  .strict();

export const receiveStockSchema = z
  .object({
    quantity: z.number().int().min(1).max(2_147_483_647),
    reason: z.string().trim().min(1).max(240),
  })
  .strict();

export const stockOutSchema = z
  .object({
    quantity: z.number().int().min(1).max(2_147_483_647),
    reason: z.string().trim().min(1).max(240),
  })
  .strict();

export const listStockMovementsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
    search: z.string().trim().max(100).default(""),
    type: z
      .enum([
        "opening_balance",
        "receipt",
        "stock_out",
        "sale",
        "adjustment",
        "sale_reversal",
      ])
      .optional(),
  })
  .strict();

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type ReceiveStockInput = z.infer<typeof receiveStockSchema>;
export type StockOutInput = z.infer<typeof stockOutSchema>;
export type ListStockMovementsQuery = z.infer<
  typeof listStockMovementsQuerySchema
>;
