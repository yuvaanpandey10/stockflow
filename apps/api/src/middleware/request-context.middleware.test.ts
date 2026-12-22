import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../app.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("request context middleware", () => {
  it("returns a request ID and emits a structured completion log", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => undefined);

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(log).toHaveBeenCalledOnce();

    const event = JSON.parse(log.mock.calls[0][0] as string) as {
      event: string;
      requestId: string;
      method: string;
      path: string;
      statusCode: number;
      durationMs: number;
    };

    expect(event).toMatchObject({
      event: "http.request",
      requestId: response.headers["x-request-id"],
      method: "GET",
      path: "/api/health",
      statusCode: 200,
    });
    expect(event.durationMs).toEqual(expect.any(Number));
  });

  it("does not expose query-string values in not-found responses or logs", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => undefined);

    const response = await request(app).get(
      "/api/not-a-real-route?token=private-value",
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe(
      "Route not found: GET /api/not-a-real-route",
    );
    expect(response.body.message).not.toContain("private-value");
    expect(log.mock.calls[0][0]).not.toContain("private-value");
  });
});
