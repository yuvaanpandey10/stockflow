import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "../../db/client.js";
import {
  emailVerificationTokens,
} from "../../db/schema/email-verification-tokens.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { sendEmailVerificationEmail } from "./email-verification-email.js";

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function issueToken(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(emailVerificationTokens.userId, userId),
          isNull(emailVerificationTokens.usedAt),
        ),
      );

    await tx.insert(emailVerificationTokens).values({
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + TOKEN_TTL_MS),
    });
  });

  return token;
}

export async function sendVerificationForUser(
  userId: string,
  email: string,
): Promise<void> {
  const token = await issueToken(userId);

  try {
    await sendEmailVerificationEmail(email, token);
  } catch (error) {
    await db
      .update(emailVerificationTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(emailVerificationTokens.tokenHash, hashToken(token)),
          isNull(emailVerificationTokens.usedAt),
        ),
      );
    throw error;
  }
}

export async function verifyEmailAddress(token: string): Promise<void> {
  const now = new Date();

  await db.transaction(async (tx) => {
    const [record] = await tx
      .select({
        id: emailVerificationTokens.id,
        userId: emailVerificationTokens.userId,
      })
      .from(emailVerificationTokens)
      .where(
        and(
          eq(emailVerificationTokens.tokenHash, hashToken(token)),
          gt(emailVerificationTokens.expiresAt, now),
          isNull(emailVerificationTokens.usedAt),
        ),
      )
      .limit(1)
      .for("update");

    if (!record) {
      throw new AppError(
        "This verification link is invalid or expired. Request a new one.",
        400,
      );
    }

    const [user] = await tx
      .update(users)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(and(eq(users.id, record.userId), eq(users.isActive, true)))
      .returning({ id: users.id });

    if (!user) {
      throw new AppError(
        "This verification link is invalid or expired. Request a new one.",
        400,
      );
    }

    await tx
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(emailVerificationTokens.userId, record.userId),
          isNull(emailVerificationTokens.usedAt),
        ),
      );
  });
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const [user] = await db
    .select({
      id: users.id,
      email: users.emailNormalized,
      verifiedAt: users.emailVerifiedAt,
    })
    .from(users)
    .where(
      and(
        eq(users.emailNormalized, normalized),
        eq(users.isActive, true),
      ),
    )
    .limit(1);

  if (!user || user.verifiedAt) return;

  const [recent] = await db
    .select({ id: emailVerificationTokens.id })
    .from(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.userId, user.id),
        gt(
          emailVerificationTokens.createdAt,
          new Date(Date.now() - RESEND_COOLDOWN_MS),
        ),
        isNull(emailVerificationTokens.usedAt),
      ),
    )
    .limit(1);

  if (recent) return;

  await sendVerificationForUser(user.id, user.email);
}
