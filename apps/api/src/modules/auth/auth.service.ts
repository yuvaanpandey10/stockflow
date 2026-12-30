import argon2 from "argon2";
import { and, eq, gt, isNotNull, isNull } from "drizzle-orm";
import { db } from "../../db/client.js";
import { sessions } from "../../db/schema/sessions.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { getFirebaseAdminAuth } from "./firebase-admin.js";
import { createSessionToken, hashSessionToken } from "./session-token.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
let dummyPasswordHash: Promise<string> | undefined;
const passwordHashOptions = {
  type: argon2.argon2id as 2,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

function isUniqueConstraintViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("code" in error && error.code === "23505") return true;
  return "cause" in error && isUniqueConstraintViolation(error.cause);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function registerUser(input: RegisterInput) {
  const emailNormalized = normalizeEmail(input.email);
  const passwordHash = await argon2.hash(input.password, passwordHashOptions);

  try {
    const [user] = await db
      .insert(users)
      .values({
        emailNormalized,
        passwordHash,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        emailVerifiedAt: null,
      })
      .returning({
        id: users.id,
        email: users.emailNormalized,
        firstName: users.firstName,
        lastName: users.lastName,
      });
    if (!user) throw new Error("User insert did not return a row.");
    return { user };
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      // Let an unverified registration be resumed with the same email.
      // Verified accounts remain unique and cannot be overwritten.
      const [pendingUser] = await db
        .update(users)
        .set({
          passwordHash,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(users.emailNormalized, emailNormalized),
            isNull(users.emailVerifiedAt),
            eq(users.isActive, true),
          ),
        )
        .returning({
          id: users.id,
          email: users.emailNormalized,
          firstName: users.firstName,
          lastName: users.lastName,
        });

      if (pendingUser) return { user: pendingUser };
      throw new AppError("An account with this email already exists.", 409);
    }
    throw error;
  }
}

export async function loginUser(
  input: LoginInput,
  existingToken: string | null,
) {
  const emailNormalized = normalizeEmail(input.email);
  const [user] = await db
    .select()
    .from(users)
    .where(
      and(eq(users.emailNormalized, emailNormalized), eq(users.isActive, true)),
    )
    .limit(1);

  const hashToVerify =
    user?.passwordHash ??
    (await (dummyPasswordHash ??= argon2.hash(
      "stockflow-invalid-user-password",
      passwordHashOptions,
    )));
  const validPassword = await argon2.verify(hashToVerify, input.password);

  if (!user || !validPassword) {
    throw new AppError("Invalid email or password.", 401);
  }
  if (!user.emailVerifiedAt) {
    throw new AppError(
      "Please verify your email address before signing in. Check your inbox or request a new verification email.",
      403,
    );
  }

  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await db.transaction(async (tx) => {
    if (existingToken) {
      await tx
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(sessions.tokenHash, hashSessionToken(existingToken)),
            isNull(sessions.revokedAt),
          ),
        );
    }
    await tx.insert(sessions).values({
      userId: user.id,
      tokenHash: hashSessionToken(token),
      expiresAt,
    });
  });

  return {
    user: {
      id: user.id,
      email: user.emailNormalized,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    token,
    expiresAt,
  };
}

export async function getSessionUser(token: string) {
  const [result] = await db
    .select({
      sessionId: sessions.id,
      userId: users.id,
      email: users.emailNormalized,
      firstName: users.firstName,
      lastName: users.lastName,
      firebaseUid: users.firebaseUid,
      sessionCreatedAt: sessions.createdAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, hashSessionToken(token)),
        gt(sessions.expiresAt, new Date()),
        isNull(sessions.revokedAt),
        eq(users.isActive, true),
        isNotNull(users.emailVerifiedAt),
      ),
    )
    .limit(1);

  if (result?.firebaseUid) {
    try {
      // Firebase password resets revoke refresh tokens. Compare the DB
      // session creation time with Firebase's revocation timestamp so a
      // previously exchanged StockFlow cookie cannot outlive that reset.
      const firebaseUser = await getFirebaseAdminAuth().getUser(
        result.firebaseUid,
      );
      const tokensRevokedAfter = firebaseUser.tokensValidAfterTime
        ? new Date(firebaseUser.tokensValidAfterTime)
        : null;
      const sessionWasRevoked = tokensRevokedAfter
        ? Math.floor(result.sessionCreatedAt.getTime() / 1000) <=
          Math.floor(tokensRevokedAfter.getTime() / 1000)
        : false;
      if (
        firebaseUser.disabled ||
        firebaseUser.emailVerified !== true ||
        firebaseUser.email?.trim().toLowerCase() !== result.email ||
        sessionWasRevoked
      ) {
        await db
          .update(sessions)
          .set({ revokedAt: new Date() })
          .where(eq(sessions.id, result.sessionId));
        return null;
      }
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "auth/user-not-found"
      ) {
        await db
          .update(sessions)
          .set({ revokedAt: new Date() })
          .where(eq(sessions.id, result.sessionId));
        return null;
      }
      throw new AppError(
        "Unable to verify your Firebase account status. Please try again.",
        503,
      );
    }
  }

  if (result) {
    await db
      .update(sessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(sessions.id, result.sessionId));
  }

  return result
    ? {
        id: result.userId,
        email: result.email,
        firstName: result.firstName,
        lastName: result.lastName,
      }
    : null;
}

export async function revokeSession(token: string): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.tokenHash, hashSessionToken(token)),
        isNull(sessions.revokedAt),
      ),
    );
}
