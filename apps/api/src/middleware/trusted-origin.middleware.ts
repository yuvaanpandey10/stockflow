import type { RequestHandler } from "express";
import { env } from "../config/env.js";

const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const requireTrustedOriginForMutations: RequestHandler = (
  req,
  res,
  next,
) => {
  if (!unsafeMethods.has(req.method)) {
    next();
    return;
  }

  if (req.get("origin") !== env.CLIENT_URL) {
    res.status(403).json({
      success: false,
      message: "Request origin is not allowed.",
      requestId: res.locals.requestId,
    });
    return;
  }

  next();
};
