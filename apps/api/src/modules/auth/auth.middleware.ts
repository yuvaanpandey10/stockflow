import type { RequestHandler } from "express";
import { getSessionUser } from "./auth.service.js";
import { readSessionToken } from "./session-token.js";

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        email: string;
        firstName: string;
        lastName: string;
      };
    }
  }
}

export const requireAuthentication: RequestHandler = async (req, res, next) => {
  try {
    const token = readSessionToken(req.headers.cookie);
    if (!token) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required." });
      return;
    }
    const user = await getSessionUser(token);
    if (!user) {
      res
        .status(401)
        .json({ success: false, message: "Authentication required." });
      return;
    }
    req.authUser = user;
    next();
  } catch (error) {
    next(error);
  }
};
