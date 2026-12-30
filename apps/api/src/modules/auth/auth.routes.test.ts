import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../../app.js";

describe("authentication routes", () => {
  it("rejects cookie-authenticated mutations without a trusted origin", async () => {
    const response = await request(app).post("/api/v1/auth/logout").send({});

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

  it("requires a session before account deletion", async () => {
    const response = await request(app)
      .delete("/api/v1/profile")
      .set("Origin", "http://localhost:5173")
      .send({ password: "not-a-password", confirmation: "DELETE" });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it("requires a session before shop deletion", async () => {
    const response = await request(app)
      .delete("/api/v1/organizations/11111111-1111-4111-8111-111111111111")
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it("requires a Firebase ID token before creating a StockFlow session", async () => {
    const response = await request(app)
      .post("/api/v1/firebase-auth/session")
      .set("Origin", "http://localhost:5173")
      .send({});

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it("does not authenticate a request without a session cookie", async () => {
    const response = await request(app).get("/api/v1/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required.");
  });

  it("throttles repeated credential submissions from the same client", async () => {
    const statuses: number[] = [];

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .set("Origin", "http://localhost:5173")
        .send({ email: "invalid-email", password: "x" });
      statuses.push(response.status);
    }

    expect(statuses.slice(0, 9)).toEqual(Array(9).fill(400));
    expect(statuses[9]).toBe(429);
  });

  it("validates password reset request email addresses", async () => {
    const response = await request(app)
      .post("/api/v1/auth/password-reset/request")
      .set("Origin", "http://localhost:5173")
      .send({ email: "not-an-email" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("rejects malformed email verification tokens before persistence is accessed", async () => {
    const response = await request(app)
      .post("/api/v1/auth/verify-email")
      .set("Origin", "http://localhost:5173")
      .send({ token: "invalid" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("validates verification resend email addresses", async () => {
    const response = await request(app)
      .post("/api/v1/auth/verify-email/resend")
      .set("Origin", "http://localhost:5173")
      .send({ email: "not-an-email" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("rejects malformed reset tokens before persistence is accessed", async () => {
    const response = await request(app)
      .post("/api/v1/auth/password-reset/confirm")
      .set("Origin", "http://localhost:5173")
      .send({ token: "invalid", password: "a-secure-password-123" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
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
