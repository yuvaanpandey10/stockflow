import { eq } from "drizzle-orm";
import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { db } from "../../db/client.js";
import { sessions } from "../../db/schema/sessions.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { getFirebaseAdminAuth } from "./firebase-admin.js";
import {
  createSessionToken,
  hashSessionToken,
  readSessionToken,
} from "./session-token.js";

const router: ReturnType<typeof Router> = Router();
const exchangeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many sign-in attempts. Try again later.",
  },
});
const exchangeSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
  })
  .strict();
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

function setSessionCookie(
  res: import("express").Response,
  token: string,
  expiresAt: Date,
) {
  res.cookie(env.SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    expires: expiresAt,
  });
}

router.post("/session", exchangeLimiter, async (req, res, next) => {
  const authorization = req.header("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(authorization);
  if (!match) {
    res
      .status(401)
      .json({ success: false, message: "A Firebase ID token is required." });
    return;
  }

  const parsed = exchangeSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res
      .status(400)
      .json({ success: false, message: "Invalid profile details." });
    return;
  }

  try {
    const adminAuth = getFirebaseAdminAuth();
    const decoded = await adminAuth.verifyIdToken(match[1], true).catch(() => {
      throw new AppError(
        "Your sign-in token is invalid or expired. Please sign in again.",
        401,
      );
    });
    if (
      !decoded.uid ||
      decoded.email_verified !== true ||
      typeof decoded.email !== "string"
    ) {
      throw new AppError("Verify your email address before signing in.", 403);
    }

    const emailNormalized = decoded.email.trim().toLowerCase();
    if (!emailNormalized || emailNormalized.length > 320) {
      throw new AppError(
        "The verified Firebase account has an invalid email address.",
        400,
      );
    }

    const firstName =
      parsed.data.firstName ?? decoded.name?.trim().split(/\s+/)[0] ?? "";
    const lastName =
      parsed.data.lastName ??
      decoded.name?.trim().split(/\s+/).slice(1).join(" ") ??
      "";
    if (
      !firstName ||
      !lastName ||
      firstName.length > 80 ||
      lastName.length > 80
    ) {
      throw new AppError(
        "Your first and last name are required. Update your Firebase profile and try again.",
        400,
      );
    }

    let [user] = await db
      .select()
      .from(users)
      .where(eq(users.firebaseUid, decoded.uid))
      .limit(1);
    if (user) {
      if (user.emailNormalized !== emailNormalized) {
        throw new AppError(
          "Your Firebase email has changed. Contact support to securely update your StockFlow account email.",
          409,
        );
      }
      if (!user.isActive)
        throw new AppError("This StockFlow account is inactive.", 403);
      if (!user.emailVerifiedAt) {
        const [verifiedUser] = await db
          .update(users)
          .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
          .where(eq(users.id, user.id))
          .returning();
        if (!verifiedUser)
          throw new AppError("Unable to activate your StockFlow account.", 500);
        user = verifiedUser;
      }
    } else {
      const [emailOwner] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.emailNormalized, emailNormalized))
        .limit(1);
      if (emailOwner) {
        throw new AppError(
          "An account already uses this email address. Sign in using its existing authentication method or contact support.",
          409,
        );
      }

      const [created] = await db
        .insert(users)
        .values({
          firebaseUid: decoded.uid,
          emailNormalized,
          passwordHash: null,
          firstName,
          lastName,
          emailVerifiedAt: new Date(),
        })
        .returning();
      if (!created)
        throw new AppError("Unable to create your StockFlow account.", 500);
      user = created;
    }

    const token = createSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
    const previousToken = readSessionToken(req.headers.cookie);
    await db.transaction(async (tx) => {
      if (previousToken) {
        await tx
          .update(sessions)
          .set({ revokedAt: new Date() })
          .where(eq(sessions.tokenHash, hashSessionToken(previousToken)));
      }
      await tx.insert(sessions).values({
        userId: user.id,
        tokenHash: hashSessionToken(token),
        expiresAt,
      });
    });

    setSessionCookie(res, token, expiresAt);
    res.status(200).json({
      success: true,
      user: {
        id: user.id,
        email: user.emailNormalized,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
