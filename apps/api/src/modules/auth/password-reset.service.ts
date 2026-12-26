import argon2 from "argon2";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, gte, isNull, ne } from "drizzle-orm";
import { db } from "../../db/client.js";
import { passwordResetTokens } from "../../db/schema/password-reset-tokens.js";
import { sessions } from "../../db/schema/sessions.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { sendPasswordResetEmail } from "./password-reset-email.js";

const RESET_TOKEN_DURATION_MS = 30 * 60 * 1000;
const RESET_REQUEST_COOLDOWN_MS = 60 * 1000;
const passwordHashOptions = {
  type: argon2.argon2id as 2,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function requestPasswordReset(email: string): Promise<void> {
  const startedAt = Date.now();
  const now = new Date();
  const token = randomBytes(32).toString("hex");
  const issued = await db.transaction(async (tx) => {
    const [user] = await tx
      .select({
        id: users.id,
        email: users.emailNormalized,
      })
      .from(users)
      .where(
        and(
          eq(users.emailNormalized, normalizeEmail(email)),
          eq(users.isActive, true),
        ),
      )
      .limit(1)
      .for("update");

    if (!user) return null;

    const [recentRequest] = await tx
      .select({ id: passwordResetTokens.id })
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.userId, user.id),
          gte(
            passwordResetTokens.createdAt,
            new Date(now.getTime() - RESET_REQUEST_COOLDOWN_MS),
          ),
        ),
      )
      .limit(1);

    if (recentRequest) return null;

    await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(passwordResetTokens.userId, user.id),
          isNull(passwordResetTokens.usedAt),
        ),
      );

    await tx.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: hashResetToken(token),
      expiresAt: new Date(now.getTime() + RESET_TOKEN_DURATION_MS),
    });

    return user;
  });

  if (issued) {
    // Do not wait for the mail provider: response timing should not reveal
    // whether an account exists, and provider latency should not block users.
    void sendPasswordResetEmail(issued.email, token).catch(async () => {
      console.error("Password reset email delivery failed.");
      try {
        await db
          .update(passwordResetTokens)
          .set({ usedAt: new Date() })
          .where(
            and(
              eq(passwordResetTokens.tokenHash, hashResetToken(token)),
              isNull(passwordResetTokens.usedAt),
            ),
          );
      } catch {
        console.error(
          "Unable to invalidate an undelivered password reset token.",
        );
      }
    });
  }

  // Keep unknown-account and known-account responses on a similar time floor.
  const remainingDelay = 300 - (Date.now() - startedAt);
  if (remainingDelay > 0) {
    await new Promise((resolve) => setTimeout(resolve, remainingDelay));
  }
}

export async function resetUserPassword(
  token: string,
  password: string,
): Promise<void> {
  const tokenHash = hashResetToken(token);
  const now = new Date();
  const [resetToken] = await db
    .select({
      id: passwordResetTokens.id,
      userId: passwordResetTokens.userId,
    })
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        gt(passwordResetTokens.expiresAt, now),
        isNull(passwordResetTokens.usedAt),
      ),
    )
    .limit(1);

  if (!resetToken) {
    throw new AppError(
      "This password reset link is invalid or expired.",
      400,
    );
  }

  const passwordHash = await argon2.hash(password, passwordHashOptions);

  await db.transaction(async (tx) => {
    // Lock the user first so reset issuance and confirmation acquire rows in
    // the same order and cannot deadlock while invalidating outstanding links.
    const [lockedUser] = await tx
      .select({ id: users.id })
      .from(users)
      .where(
        and(eq(users.id, resetToken.userId), eq(users.isActive, true)),
      )
      .limit(1)
      .for("update");

    if (!lockedUser) {
      throw new AppError(
        "This password reset link is invalid or expired.",
        400,
      );
    }

    const consumedAt = new Date();
    const [claimedToken] = await tx
      .update(passwordResetTokens)
      .set({ usedAt: consumedAt })
      .where(
        and(
          eq(passwordResetTokens.id, resetToken.id),
          gt(passwordResetTokens.expiresAt, consumedAt),
          isNull(passwordResetTokens.usedAt),
        ),
      )
      .returning({ userId: passwordResetTokens.userId });

    if (!claimedToken) {
      throw new AppError(
        "This password reset link is invalid or expired.",
        400,
      );
    }

    const [updatedUser] = await tx
      .update(users)
      .set({ passwordHash, updatedAt: consumedAt })
      .where(
        and(eq(users.id, claimedToken.userId), eq(users.isActive, true)),
      )
      .returning({ id: users.id });

    if (!updatedUser) {
      throw new AppError(
        "This password reset link is invalid or expired.",
        400,
      );
    }

    await tx
      .update(sessions)
      .set({ revokedAt: consumedAt })
      .where(
        and(
          eq(sessions.userId, claimedToken.userId),
          isNull(sessions.revokedAt),
        ),
      );

    await tx
      .update(passwordResetTokens)
      .set({ usedAt: consumedAt })
      .where(
        and(
          eq(passwordResetTokens.userId, claimedToken.userId),
          ne(passwordResetTokens.id, resetToken.id),
          isNull(passwordResetTokens.usedAt),
        ),
      );
  });
}
