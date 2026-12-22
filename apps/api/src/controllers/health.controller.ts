import { sql } from "drizzle-orm";
import type { RequestHandler } from "express";
import { db } from "../db/client.js";

export const getHealth: RequestHandler = (_req, res) => {
  res.status(200).json({
    success: true,
    message: "StockFlow API is running",
    timestamp: new Date().toISOString(),
  });
};

export const getReadiness: RequestHandler = async (_req, res) => {
  try {
    await db.execute(sql`select 1`);
    res.status(200).json({
      success: true,
      status: "ready",
      requestId: res.locals.requestId,
    });
  } catch {
    console.error(
      JSON.stringify({
        level: "error",
        event: "health.readiness.failed",
        requestId: res.locals.requestId,
      }),
    );
    res.status(503).json({
      success: false,
      status: "not_ready",
      message: "Database unavailable",
      requestId: res.locals.requestId,
    });
  }
};
