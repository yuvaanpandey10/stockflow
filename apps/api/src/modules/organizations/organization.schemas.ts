import { z } from "zod";

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(80)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Use lowercase letters, numbers, and single hyphens.",
  );

export const createOrganizationSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: slugSchema,
    currencyCode: z
      .string()
      .trim()
      .toUpperCase()
      .length(3)
      .regex(/^[A-Z]{3}$/)
      .default("USD"),
    timezone: z.string().trim().min(1).max(64).default("UTC"),
  })
  .superRefine((value, context) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value.timezone });
    } catch {
      context.addIssue({
        code: "custom",
        path: ["timezone"],
        message: "Enter a valid IANA timezone, such as Asia/Kathmandu.",
      });
    }
  });

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
