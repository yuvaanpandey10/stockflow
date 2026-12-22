import type { ErrorRequestHandler } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import { reportServerError } from "../monitoring/sentry.js";

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const isAppError = error instanceof AppError;
  const statusCode = isAppError ? error.statusCode : 500;
  const message = isAppError ? error.message : "Internal server error";

  if (!isAppError || statusCode >= 500) {
    if (statusCode >= 500) void reportServerError(error);
    console.error(
      JSON.stringify({
        level: "error",
        event: "http.error",
        requestId: res.locals.requestId,
        method: req.method,
        path: req.path,
        statusCode,
        errorName: error instanceof Error ? error.name : "UnknownError",
      }),
    );
  }

  res.status(statusCode).json({
    requestId: res.locals.requestId,
    success: false,
    message,
    ...(env.NODE_ENV === "development" && error instanceof Error
      ? { stack: error.stack }
      : {}),
  });
};
