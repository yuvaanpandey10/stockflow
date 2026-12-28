import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { db } from "../../db/client.js";
import {
  emailVerificationTokens,
} from "../../db/schema/email-verification-tokens.js";
import { memberships } from "../../db/schema/memberships.js";
import { passwordResetTokens } from "../../db/schema/password-reset-tokens.js";
import { sessions } from "../../db/schema/sessions.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { requireAuthentication } from "../auth/auth.middleware.js";

const router: ReturnType<typeof Router> = Router();

const updateProfileSchema = z
  .object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
  })
  .strict();

const deleteAccountSchema = z
  .object({
    password: z.string().min(1).max(128),
    confirmation: z.literal("DELETE"),
  })
  .strict();

router.use(requireAuthentication);

router.patch("/", async (req, res, next) => {
  const parsed = updateProfileSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: "Invalid profile details.",
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const [user] = await db
      .update(users)
      .set({
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.authUser!.id))
      .returning({
        id: users.id,
        email: users.emailNormalized,
        firstName: users.firstName,
        lastName: users.lastName,
      });

    if (!user) throw new AppError("Account not found.", 404);
    res.status(200).json({ success: true, user });
  } catch (error) {
    next(error);
  }
});

router.delete("/", async (req, res, next) => {
  if (env.DEMO_MODE) {
    res.status(403).json({
      success: false,
      message: "Account deletion is disabled in the demo environment.",
    });
    return;
  }

  const parsed = deleteAccountSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message:
        "Enter your password and type DELETE to confirm account deletion.",
    });
    return;
  }

  try {
    const [user] = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(and(eq(users.id, req.authUser!.id), eq(users.isActive, true)))
      .limit(1);

    if (
      !user ||
      !(await argon2.verify(user.passwordHash, parsed.data.password))
    ) {
      throw new AppError("Your password is incorrect.", 401);
    }

    const [ownedShop] = await db
      .select({ id: memberships.organizationId })
      .from(memberships)
      .where(
        and(
          eq(memberships.userId, user.id),
          eq(memberships.role, "owner"),
        ),
      )
      .limit(1);

    if (ownedShop) {
      throw new AppError(
        "Delete or transfer ownership of every shop you own before deleting your account. This protects your shop's access and records.",
        409,
      );
    }

    const replacementHash = await argon2.hash(
      randomBytes(48).toString("hex"),
      {
        type: argon2.argon2id,
        memoryCost: 19_456,
        timeCost: 2,
        parallelism: 1,
      },
    );
    const now = new Date();

    await db.transaction(async (tx) => {
      await tx
        .update(sessions)
        .set({ revokedAt: now })
        .where(eq(sessions.userId, user.id));
      await tx
        .delete(passwordResetTokens)
        .where(eq(passwordResetTokens.userId, user.id));
      await tx
        .delete(emailVerificationTokens)
        .where(eq(emailVerificationTokens.userId, user.id));

      // Keep anonymized membership references so retained shop ledgers\n      // remain valid.
      await tx
        .update(memberships)
        .set({ status: "suspended", updatedAt: now })
        .where(eq(memberships.userId, user.id));
      await tx
        .update(users)
        .set({
          emailNormalized: `deleted+${user.id}@accounts.stockflow.invalid`,
          firstName: "Deleted",
          lastName: "User",
          passwordHash: replacementHash,
          emailVerifiedAt: null,
          isActive: false,
          updatedAt: now,
        })
        .where(eq(users.id, user.id));
    });

    res.clearCookie(env.SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });
    res.status(200).json({
      success: true,
      message:
        "Your account has been deactivated and personal details anonymized. Shop records are retained where needed for business history.",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
