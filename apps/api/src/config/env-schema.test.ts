import { describe, expect, it } from "vitest";
import { envSchema } from "./env-schema.js";

const productionEnvironment = {
  NODE_ENV: "production",
  CLIENT_URL: "https://stockflow.example.com",
  DATABASE_URL: "postgresql://user:pass@localhost/stockflow",
  SESSION_SECRET: "unique-production-secret-with-more-than-32-characters",
};

describe("production environment validation", () => {
  it("accepts a complete production configuration", () => {
    expect(envSchema.safeParse(productionEnvironment).success).toBe(true);
  });

  it("rejects the local development session secret in production", () => {
    const result = envSchema.safeParse({
      ...productionEnvironment,
      SESSION_SECRET: "stockflow-local-development-secret-change-before-deploy",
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
