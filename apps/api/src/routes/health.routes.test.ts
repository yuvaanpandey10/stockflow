import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { executeMock } = vi.hoisted(() => ({
  executeMock: vi.fn(),
}));

vi.mock("../db/client.js", () => ({
  db: {
    execute: executeMock,
  },
}));

import app from "../app.js";

describe("GET /api/health", () => {
  it("should return a successful liveness response", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "StockFlow API is running",
      timestamp: expect.any(String),
    });
  });
});

describe("GET /api/health/ready", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns ready when the database responds", async () => {
    executeMock.mockResolvedValue([]);

    const response = await request(app).get("/api/health/ready");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      status: "ready",
      requestId: response.headers["x-request-id"],
    });
    expect(executeMock).toHaveBeenCalledTimes(1);
  });

  it("returns a generic 503 when the database is unavailable", async () => {
    executeMock.mockRejectedValue(
      new Error("postgres://private-connection-details"),
    );

    const response = await request(app).get("/api/health/ready");

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      success: false,
      status: "not_ready",
      message: "Database unavailable",
      requestId: response.headers["x-request-id"],
    });
    expect(JSON.stringify(response.body)).not.toContain("private-connection");
  });
});
