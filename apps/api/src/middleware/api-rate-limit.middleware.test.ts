import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApiRateLimiter } from "./api-rate-limit.middleware.js";

describe("API rate limiting", () => {
  it("returns 429 after the configured request budget is exhausted", async () => {
    const app = express();
    app.use(createApiRateLimiter(2, 60_000));
    app.get("/resource", (_req, res) =>
      res.status(200).json({ success: true }),
    );

    expect((await request(app).get("/resource")).status).toBe(200);
    expect((await request(app).get("/resource")).status).toBe(200);
    const limited = await request(app).get("/resource");
    expect(limited.status).toBe(429);
    expect(limited.body).toMatchObject({
      success: false,
      message: "Too many requests. Please slow down and try again shortly.",
    });
    expect(limited.headers["ratelimit"]).toBeDefined();
  });
});
