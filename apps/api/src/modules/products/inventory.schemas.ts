import { z } from "zod";

export const productIdSchema = z.string().uuid();

export const adjustStockSchema = z.object({
  quantityDelta: z
    .number()
    .int()
    .min(-2_147_483_647)
    .max(2_147_483_647)
    .refine((value) => value !== 0, "Quantity change cannot be zero."),
  reason: z.string().trim().min(1).max(240),
});

export const receiveStockSchema = z.object({
  quantity: z.number().int().min(1).max(2_147_483_647),
  reason: z.string().trim().min(1).max(240),
});

export type AdjustStockInput = z.infer<typeof adjustStockSchema>;
export type ReceiveStockInput = z.infer<typeof receiveStockSchema>;
