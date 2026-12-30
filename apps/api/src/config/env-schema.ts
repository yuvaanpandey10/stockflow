import { z } from "zod";

export const LOCAL_SESSION_SECRET =
  "stockflow-local-development-secret-change-before-deploy";

export const envSchema = z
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
    SENTRY_ENVIRONMENT: z
      .enum(["development", "test", "staging", "production"])
      .optional(),
    SESSION_SECRET: z.string().min(32).default(LOCAL_SESSION_SECRET),
    DEMO_MODE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    RESEND_API_KEY: z.string().min(1).optional(),
    AUTH_EMAIL_FROM: z.string().min(1).optional(),
    CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
    CLOUDINARY_API_KEY: z.string().min(1).optional(),
    CLOUDINARY_API_SECRET: z.string().min(1).optional(),
    R2_ACCOUNT_ID: z.string().min(1).optional(),
    R2_ACCESS_KEY_ID: z.string().min(1).optional(),
    R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    R2_BUCKET_NAME: z.string().min(1).optional(),
    // Keep public logo URLs HTTPS and readable by the frontend.
    R2_PUBLIC_BASE_URL: z
      .string()
      .url()
      .refine(
        (value) => value.startsWith("https://"),
        "R2_PUBLIC_BASE_URL must use HTTPS.",
      )
      .optional(),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV !== "production") return;

    if (!value.DEMO_MODE && !value.RESEND_API_KEY) {
      context.addIssue({
        code: "custom",
        path: ["RESEND_API_KEY"],
        message: "RESEND_API_KEY is required in production.",
      });
    }
    if (!value.DEMO_MODE && !value.AUTH_EMAIL_FROM) {
      context.addIssue({
        code: "custom",
        path: ["AUTH_EMAIL_FROM"],
        message: "AUTH_EMAIL_FROM is required in production.",
      });
    }

    if (value.SESSION_SECRET.length < 64) {
      context.addIssue({
        code: "custom",
        path: ["SESSION_SECRET"],
        message:
          "SESSION_SECRET must contain at least 64 characters in production.",
      });
    }

    if (value.SESSION_SECRET === LOCAL_SESSION_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["SESSION_SECRET"],
        message:
          "SESSION_SECRET must be replaced with a unique production secret.",
      });
    }

    if (!value.DATABASE_URL) {
      context.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "DATABASE_URL must be configured in production.",
      });
    }

    if (!value.CLIENT_URL.startsWith("https://")) {
      context.addIssue({
        code: "custom",
        path: ["CLIENT_URL"],
        message: "CLIENT_URL must use HTTPS in production.",
      });
    }
  });
