import { z } from "zod";

export const requestPasswordResetSchema = z
  .object({
    email: z.string().trim().email().max(320),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().regex(/^[a-f0-9]{64}$/),
    password: z.string().min(12).max(128),
  })
  .strict();
