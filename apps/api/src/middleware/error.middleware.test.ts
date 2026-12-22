import type { Request, Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "./error.middleware.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("error handler", () => {
  it("emits a structured error log with request context without logging sensitive error details", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = {
      locals: { requestId: "request-123" },
      status: vi.fn(),
      json: vi.fn(),
    };
    response.status.mockReturnValue(response);

    errorHandler(
      new Error("database password must never appear in logs"),
      { method: "POST", path: "/api/v1/sales" } as Request,
      response as unknown as Response,
      vi.fn(),
    );

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: "request-123",
        success: false,
        message: "Internal server error",
      }),
    );
    expect(log).toHaveBeenCalledOnce();

    const event = JSON.parse(log.mock.calls[0][0] as string) as {
      level: string;
      event: string;
      requestId: string;
      method: string;
      path: string;
      statusCode: number;
      errorName: string;
    };
    expect(event).toMatchObject({
      level: "error",
      event: "http.error",
      requestId: "request-123",
      method: "POST",
      path: "/api/v1/sales",
      statusCode: 500,
      errorName: "Error",
    });
    expect(log.mock.calls[0][0]).not.toContain("database password");
  });
});
