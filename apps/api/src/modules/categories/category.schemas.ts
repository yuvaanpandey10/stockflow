import { z } from "zod";

const categoryName = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .transform((value) => value.replace(/\\s+/g, " "));

const optionalDescription = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .optional()
  .transform((value) => value?.trim() || null);

export const createCategorySchema = z.object({
  name: categoryName,
  description: optionalDescription,
});

export const updateCategorySchema = z
  .object({
    name: categoryName.optional(),
    description: optionalDescription,
  })
  .refine(
    (input) =>
      Object.prototype.hasOwnProperty.call(input, "name") ||
      Object.prototype.hasOwnProperty.call(input, "description"),
    { message: "At least one category field must be provided." },
  );

export const categoryIdSchema = z.string().uuid();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
