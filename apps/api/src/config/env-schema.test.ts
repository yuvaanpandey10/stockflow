import { describe, expect, it } from "vitest";
import { envSchema, LOCAL_SESSION_SECRET } from "./env-schema.js";

const productionEnvironment = {
  NODE_ENV: "production",
  CLIENT_URL: "https://stockflow.example.com",
  DATABASE_URL: "postgresql://user:pass@localhost/stockflow",
  SESSION_SECRET: "x".repeat(64),
  RESEND_API_KEY: "re_test_key",
  AUTH_EMAIL_FROM: "StockFlow <accounts@example.com>",
};

describe("production environment validation", () => {
  it("accepts a complete production configuration", () => {
    expect(envSchema.safeParse(productionEnvironment).success).toBe(true);
  });

  it("rejects production session secrets shorter than 64 characters", () => {
    const result = envSchema.safeParse({
      ...productionEnvironment,
      SESSION_SECRET: "short-but-longer-than-thirty-two-characters",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.SESSION_SECRET).toBeDefined();
    }
  });

  it("rejects the local development session secret in production", () => {
    const result = envSchema.safeParse({
      ...productionEnvironment,
      SESSION_SECRET: LOCAL_SESSION_SECRET,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = result.error.flatten().fieldErrors;
      expect(errors.SESSION_SECRET).toBeDefined();
    }
  });

  it("requires a database URL in production", () => {
    const { DATABASE_URL, ...configuration } = productionEnvironment;
    const result = envSchema.safeParse(configuration);

    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = result.error.flatten().fieldErrors;
      expect(errors.DATABASE_URL).toBeDefined();
    }
  });

  it("requires password reset email delivery configuration in production", () => {
    const result = envSchema.safeParse({
      ...productionEnvironment,
      RESEND_API_KEY: undefined,
      AUTH_EMAIL_FROM: undefined,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = result.error.flatten().fieldErrors;
      expect(errors.RESEND_API_KEY).toBeDefined();
      expect(errors.AUTH_EMAIL_FROM).toBeDefined();
    }
  });

  it("requires an HTTPS client origin in production", () => {
    const result = envSchema.safeParse({
      ...productionEnvironment,
      CLIENT_URL: "http://stockflow.example.com",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = result.error.flatten().fieldErrors;
      expect(errors.CLIENT_URL).toBeDefined();
    }
  });

  it("keeps local development defaults available outside production", () => {
    const result = envSchema.safeParse({ NODE_ENV: "development" });

    expect(result.success).toBe(true);
  });
});

describe("demo mode configuration", () => {
  it("keeps demo mode disabled by default", () => {
    const result = envSchema.safeParse({ NODE_ENV: "development" });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.DEMO_MODE).toBe(false);
  });

  it("enables demo mode only for the explicit true value", () => {
    const result = envSchema.safeParse({
      ...productionEnvironment,
      DEMO_MODE: "true",
    });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.DEMO_MODE).toBe(true);
  });
});

describe("Cloudinary configuration", () => {
  it("keeps Cloudinary optional for environments that do not upload logos", () => {
    const result = envSchema.safeParse({ NODE_ENV: "development" });
    expect(result.success).toBe(true);
  });

  it("accepts Cloudinary credentials when all values are configured", () => {
    const result = envSchema.safeParse({
      NODE_ENV: "development",
      CLOUDINARY_CLOUD_NAME: "example-cloud",
      CLOUDINARY_API_KEY: "example-api-key",
      CLOUDINARY_API_SECRET: "example-api-secret",
    });
    expect(result.success).toBe(true);
  });
});
