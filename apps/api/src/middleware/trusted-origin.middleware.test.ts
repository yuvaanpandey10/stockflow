import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../app.js";

type MutationMethod = "POST" | "PUT" | "PATCH" | "DELETE";

function mutationRequest(method: MutationMethod, origin?: string) {
  const path = "/api/v1/security-origin-test";
  const pending =
    method === "POST"
      ? request(app).post(path)
      : method === "PUT"
        ? request(app).put(path)
        : method === "PATCH"
          ? request(app).patch(path)
          : request(app).delete(path);

  const withOrigin = origin ? pending.set("Origin", origin) : pending;
  return withOrigin.send({});
}

describe("trusted origin protection", () => {
  it.each(["POST", "PUT", "PATCH", "DELETE"] as const)(
    "rejects %s mutations when the Origin header is missing",
    async (method) => {
      const response = await mutationRequest(method);

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        success: false,
        message: "Request origin is not allowed.",
        requestId: response.headers["x-request-id"],
      });
    },
  );

  it.each([
    "https://untrusted.example",
    "https://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5173/",
    "null",
  ])("rejects a non-exact trusted origin: %s", async (origin) => {
    const response = await mutationRequest("POST", origin);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Request origin is not allowed.");
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"] as const)(
    "allows %s mutations with the configured origin to reach routing",
    async (method) => {
      const response = await mutationRequest(method, "http://localhost:5173");

      expect(response.status).toBe(404);
      expect(response.body.message).not.toBe("Request origin is not allowed.");
    },
  );

  it("protects authentication endpoints before validating their payload", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "not-an-email", password: "short" });

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Request origin is not allowed.");
  });

  it("does not require an origin for read-only requests", async () => {
    const response = await request(app).get("/api/v1/products");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required.");
  });
});
