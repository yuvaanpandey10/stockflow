import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const currentDirectory = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(currentDirectory, "../../../../.env"),
});

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CLIENT_URL: z.string().url().default("http://localhost:5173"),
    DATABASE_URL: z.string().url().optional(),
    SENTRY_DSN: z
      .string()
      .url()
      .refine((value) => value.startsWith("https://"), {
        message: "SENTRY_DSN must use HTTPS.",
      })
      .optional(),
    SESSION_SECRET: z
      .string()
      .min(32)
      .default("stockflow-local-development-secret-change-before-deploy"),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV === "production" && !process.env.SESSION_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["SESSION_SECRET"],
        message: "SESSION_SECRET must be configured in production.",
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:");
  console.error(parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsedEnv.data,
  SESSION_COOKIE_NAME:
    parsedEnv.data.NODE_ENV === "production"
      ? "__Host-stockflow_session"
      : "stockflow_session",
};
