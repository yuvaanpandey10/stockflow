import { z } from "zod";

const categoryName = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .transform((value) => value.replace(/\s+/g, " "));

const createDescription = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .transform((value) => value?.trim() || null);

const updateDescription = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .transform((value) =>
    value === undefined ? undefined : value?.trim() || null,
  );

export const createCategorySchema = z
  .object({
    name: categoryName,
    description: createDescription,
  })
  .strict();

export const updateCategorySchema = z
  .object({
    name: categoryName.optional(),
    description: updateDescription,
  })
  .strict()
  .refine(
    (input) => input.name !== undefined || input.description !== undefined,
    {
      message: "At least one category field must be provided.",
    },
  );

export const categoryIdSchema = z.string().uuid();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
