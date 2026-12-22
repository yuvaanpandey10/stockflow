import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../../app.js";

describe("authentication routes", () => {
  it("rejects cookie-authenticated mutations without a trusted origin", async () => {
    const response = await request(app)
      .post("/api/v1/auth/logout")
      .send({});

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Request origin is not allowed.");
  });

  it("validates registration input before accessing persistence", async () => {
    const response = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", "http://localhost:5173")
      .send({ email: "not-an-email", password: "short" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("does not authenticate a request without a session cookie", async () => {
    const response = await request(app).get("/api/v1/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required.");
  });

  it("clears the session cookie on sign-out even when already signed out", async () => {
    const response = await request(app)
      .post("/api/v1/auth/logout")
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(200);
    expect(response.headers["set-cookie"]).toEqual(
      expect.arrayContaining([expect.stringContaining("stockflow_session=;")]),
    );
  });
});
