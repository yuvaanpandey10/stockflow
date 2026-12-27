import { rateLimit } from "express-rate-limit";

export function createApiRateLimiter(limit = 300, windowMs = 60_000) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many requests. Please slow down and try again shortly.",
    },
  });
}

// A broad safety net for every API route; auth endpoints retain their tighter limits.
export const apiRateLimiter = createApiRateLimiter();
