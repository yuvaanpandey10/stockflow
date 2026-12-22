import { Router, type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../../config/env.js";
import { requireAuthentication } from "./auth.middleware.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import { getSessionUser, loginUser, registerUser, revokeSession } from "./auth.service.js";
import { readSessionToken } from "./session-token.js";

const router = Router();
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
};

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts. Try again later." },
});

const requireTrustedOrigin: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");
  if (!origin || origin !== env.CLIENT_URL) {
    res.status(403).json({ success: false, message: "Request origin is not allowed." });
    return;
  }
  next();
};

router.use(requireTrustedOrigin);
router.use(authLimiter);

router.post("/register", async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "Invalid registration details.", errors: parsed.error.flatten().fieldErrors });
    return;
  }
  try {
    const result = await registerUser(parsed.data);
    res.cookie(env.SESSION_COOKIE_NAME, result.token, cookieOptions);
    res.status(201).json({ success: true, user: result.user });
  } catch (error) {
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "Invalid email or password." });
    return;
  }
  try {
    const previousToken = readSessionToken(req.headers.cookie);
    const result = await loginUser(parsed.data, previousToken);
    res.cookie(env.SESSION_COOKIE_NAME, result.token, cookieOptions);
    res.status(200).json({ success: true, user: result.user });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuthentication, (req, res) => {
  res.status(200).json({ success: true, user: req.authUser });
});

router.post("/logout", async (req, res, next) => {
  try {
    const token = readSessionToken(req.headers.cookie);
    if (token) await revokeSession(token);
    res.clearCookie(env.SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    res.status(200).json({ success: true, message: "Signed out successfully." });
  } catch (error) {
    next(error);
  }
});

export default router;
