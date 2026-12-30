import { createHash } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { rateLimit } from "express-rate-limit";
import { Router } from "express";
import { env } from "../../config/env.js";
import { db } from "../../db/client.js";
import { memberships } from "../../db/schema/memberships.js";
import { organizationInvitations } from "../../db/schema/organization-invitations.js";
import { organizations } from "../../db/schema/organizations.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { requireAuthentication } from "./auth.middleware.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import {
  requestPasswordResetSchema,
  resetPasswordSchema,
} from "./password-reset.schemas.js";
import {
  requestPasswordReset,
  resetUserPassword,
} from "./password-reset.service.js";
import { loginUser, registerUser, revokeSession } from "./auth.service.js";
import { readSessionToken } from "./session-token.js";
import {
  resendVerificationEmail,
  sendVerificationForUser,
  verifyEmailAddress,
} from "./email-verification.service.js";

const router: ReturnType<typeof Router> = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Try again later.",
  },
});

const passwordResetRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password reset requests. Try again later.",
  },
});

const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const verificationResendCooldownLimiter = rateLimit({
  windowMs: 30 * 1000,
  limit: 2,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Please wait 30 seconds before requesting another verification email.",
  },
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password reset attempts. Try again later.",
  },
});

function getDeliveryErrorReason(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown delivery error.";
}

function isValidEmailAddress(email: string): boolean {
  if (email.length === 0 || email.length > 320) return false;

  const atIndex = email.indexOf("@");
  if (atIndex <= 0 || atIndex !== email.lastIndexOf("@")) return false;

  const domain = email.slice(atIndex + 1);
  if (
    domain.length < 3 ||
    !domain.includes(".") ||
    domain.startsWith(".") ||
    domain.endsWith(".")
  ) {
    return false;
  }

  for (let index = 0; index < email.length; index += 1) {
    const code = email.charCodeAt(index);
    if (code <= 32 || code === 127) return false;
  }

  return true;
}

function setSessionCookie(
  res: import("express").Response,
  token: string,
  expiresAt: Date,
): void {
  res.cookie(env.SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    // The deployed web and API use separate origins; cross-origin fetches
    // need SameSite=None in production. Secure remains required by browsers.
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    expires: expiresAt,
  });
}

// Firebase is the only supported public authentication provider. These
// compatibility handlers deliberately reject legacy password/token flows.
router.post("/register", authLimiter, (req, res) => {
  if (env.DEMO_MODE) {
    res.status(403).json({
      success: false,
      message: "Public registration is disabled in this demo environment.",
    });
    return;
  }
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid registration details.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }
  res.status(410).json({
    success: false,
    message:
      "Password registration has moved to Firebase Authentication. Use the StockFlow web sign-up page.",
  });
});
router.post("/login", authLimiter, (req, res, next) => {
  if (env.DEMO_MODE) {
    next();
    return;
  }
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ success: false, message: "Invalid email or password." });
    return;
  }
  res.status(410).json({
    success: false,
    message:
      "Password sign-in is no longer available. Sign in through Firebase Authentication.",
  });
});
router.post("/verify-email", verificationLimiter, (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    res.status(400).json({
      success: false,
      message:
        "This verification link is invalid or expired. Request a new one.",
    });
    return;
  }
  res.status(410).json({
    success: false,
    message: "Email verification is handled by Firebase Authentication.",
  });
});
router.post(
  "/verify-email/resend",
  verificationLimiter,
  verificationResendCooldownLimiter,
  (req, res) => {
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim() : "";
    if (!isValidEmailAddress(email)) {
      res
        .status(400)
        .json({ success: false, message: "Enter a valid email address." });
      return;
    }
    res.status(410).json({
      success: false,
      message: "Request verification emails from the StockFlow web app.",
    });
  },
);
router.post(
  "/password-reset/request",
  passwordResetRequestLimiter,
  (req, res) => {
    const parsed = requestPasswordResetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }
    res.status(410).json({
      success: false,
      message: "Password reset is handled by Firebase Authentication.",
    });
  },
);
router.post("/password-reset/confirm", passwordResetLimiter, (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message:
        "Check the reset link and choose a password with at least 12 characters.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }
  res.status(410).json({
    success: false,
    message: "Password reset is handled by Firebase Authentication.",
  });
});

// Rate limiting is applied to credential and password-reset endpoints.

router.post("/register", authLimiter, async (req, res, next) => {
  if (env.DEMO_MODE) {
    res.status(403).json({
      success: false,
      message: "Public registration is disabled in this demo environment.",
    });
    return;
  }
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid registration details.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }
  try {
    const result = await registerUser(parsed.data);
    let deliveryFailed = false;
    try {
      await sendVerificationForUser(result.user.id, result.user.email);
    } catch (error) {
      deliveryFailed = true;
      console.error(
        "Initial email verification message could not be delivered.",
        {
          reason: getDeliveryErrorReason(error),
        },
      );
    }
    res.status(201).json({
      success: true,
      user: result.user,
      message: deliveryFailed
        ? "Your registration is saved but your email is not verified. We could not send the verification email. Use Resend verification email after the sender domain is configured."
        : "Account created. Check your inbox for a verification link. If it does not arrive, request another from the verification screen.",
    });
  } catch (error) {
    next(error);
  }
});

router.post("/verify-email", verificationLimiter, async (req, res, next) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    res.status(400).json({
      success: false,
      message:
        "This verification link is invalid or expired. Request a new one.",
    });
    return;
  }
  try {
    await verifyEmailAddress(token);
    res.status(200).json({
      success: true,
      message: "Your email is verified. You can now sign in.",
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/verify-email/resend",
  verificationLimiter,
  verificationResendCooldownLimiter,
  async (req, res, next) => {
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim() : "";
    if (!isValidEmailAddress(email)) {
      res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
      return;
    }
    try {
      if (!env.DEMO_MODE) {
        try {
          await resendVerificationEmail(email);
        } catch (error) {
          console.error("Email verification resend could not be delivered.", {
            reason: getDeliveryErrorReason(error),
          });
          res.status(502).json({
            success: false,
            message:
              "StockFlow could not send the verification email. The email provider rejected the sender or recipient. Please try again after the sender domain is configured.",
          });
          return;
        }
      }
      res.status(200).json({
        success: true,
        message:
          "If the account needs verification, a new link will be sent shortly.",
      });
    } catch (error) {
      next(error);
    }
  },
);

router.post("/login", async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid email or password.",
    });
    return;
  }
  try {
    const previousToken = readSessionToken(req.headers.cookie);
    const result = await loginUser(parsed.data, previousToken);
    setSessionCookie(res, result.token, result.expiresAt);
    res.status(200).json({ success: true, user: result.user });
  } catch (error) {
    next(error);
  }
});

router.post(
  "/password-reset/request",
  passwordResetRequestLimiter,
  async (req, res, next) => {
    const parsed = requestPasswordResetSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }
    try {
      if (!env.DEMO_MODE) {
        await requestPasswordReset(parsed.data.email);
      }
      res.status(200).json({
        success: true,
        message:
          "If an account exists for that email, a password reset link will be sent shortly.",
      });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/password-reset/confirm",
  passwordResetLimiter,
  async (req, res, next) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message:
          "Check the reset link and choose a password with at least 12 characters.",
        errors: parsed.error.flatten().fieldErrors,
      });
      return;
    }
    try {
      await resetUserPassword(parsed.data.token, parsed.data.password);
      res.status(200).json({
        success: true,
        message:
          "Your password has been reset. Sign in with your new password.",
      });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/invitations/accept",
  requireAuthentication,
  async (req, res, next) => {
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      res.status(400).json({
        success: false,
        message: "This invitation is invalid or expired.",
      });
      return;
    }

    try {
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const organization = await db.transaction(async (tx) => {
        const [user] = await tx
          .select({
            id: users.id,
            email: users.emailNormalized,
            verifiedAt: users.emailVerifiedAt,
            isActive: users.isActive,
          })
          .from(users)
          .where(eq(users.id, req.authUser!.id))
          .limit(1);

        if (!user?.isActive || !user.verifiedAt) {
          throw new AppError(
            "Verify your email address before accepting a shop invitation.",
            403,
          );
        }

        const [invitation] = await tx
          .select({
            id: organizationInvitations.id,
            organizationId: organizationInvitations.organizationId,
            email: organizationInvitations.email,
          })
          .from(organizationInvitations)
          .where(
            and(
              eq(organizationInvitations.tokenHash, tokenHash),
              gt(organizationInvitations.expiresAt, new Date()),
              isNull(organizationInvitations.acceptedAt),
              isNull(organizationInvitations.revokedAt),
            ),
          )
          .limit(1)
          .for("update");

        if (!invitation || invitation.email !== user.email) {
          throw new AppError(
            "This invitation is invalid, expired, or addressed to another account.",
            400,
          );
        }

        const [existing] = await tx
          .select({ id: memberships.id, status: memberships.status })
          .from(memberships)
          .where(
            and(
              eq(memberships.organizationId, invitation.organizationId),
              eq(memberships.userId, user.id),
            ),
          )
          .limit(1);

        if (existing?.status === "active") {
          throw new AppError("You are already a member of this shop.", 409);
        }

        if (existing) {
          await tx
            .update(memberships)
            .set({ role: "staff", status: "active", updatedAt: new Date() })
            .where(eq(memberships.id, existing.id));
        } else {
          await tx.insert(memberships).values({
            organizationId: invitation.organizationId,
            userId: user.id,
            role: "staff",
            status: "active",
          });
        }

        await tx
          .update(organizationInvitations)
          .set({ acceptedAt: new Date(), updatedAt: new Date() })
          .where(eq(organizationInvitations.id, invitation.id));

        const [shop] = await tx
          .select({ id: organizations.id, name: organizations.name })
          .from(organizations)
          .where(eq(organizations.id, invitation.organizationId))
          .limit(1);

        if (!shop) throw new AppError("Shop not found.", 404);
        return shop;
      });

      res.status(200).json({ success: true, organization });
    } catch (error) {
      next(error);
    }
  },
);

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
      sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });
    res.status(200).json({
      success: true,
      message: "Signed out successfully.",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
