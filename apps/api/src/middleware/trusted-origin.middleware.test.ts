import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../app.js";

describe("trusted origin protection", () => {
  it.each([undefined, "https://untrusted.example"])(
    "rejects mutation requests with origin %s",
    async (origin) => {
      let pending = request(app).post("/api/v1/sales").send({});
      if (origin) pending = pending.set("Origin", origin);

      const response = await pending;

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        success: false,
        message: "Request origin is not allowed.",
        requestId: response.headers["x-request-id"],
      });
    },
  );

  it("allows the configured origin to continue to authentication", async () => {
    const response = await request(app)
      .post("/api/v1/sales")
      .set("Origin", "http://localhost:5173")
      .send({});

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required.");
  });

  it("does not require an origin for read-only requests", async () => {
    const response = await request(app).get("/api/v1/products");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required.");
  });
});
