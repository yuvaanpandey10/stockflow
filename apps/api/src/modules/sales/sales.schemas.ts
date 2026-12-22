import { z } from "zod";

export const saleIdSchema = z.string().uuid();

export const createSaleSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            productId: z.string().uuid(),
            quantity: z.number().int().min(1).max(2_147_483_647),
          })
          .strict(),
      )
      .min(1)
      .max(100)
      .refine(
        (items) =>
          new Set(items.map((item) => item.productId)).size === items.length,
        {
          message: "A product can only appear once in a sale.",
        },
      ),
  })
  .strict();

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
