import argon2 from "argon2";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "../../db/client.js";
import { sessions } from "../../db/schema/sessions.js";
import { users } from "../../db/schema/users.js";
import { AppError } from "../../utils/app-error.js";
import { createSessionToken, hashSessionToken } from "./session-token.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const passwordHashOptions: argon2.Options & { type: number } = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function createSession(userId: string) {
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await db.insert(sessions).values({
    userId,
    tokenHash: hashSessionToken(token),
    expiresAt,
  });
  return { token, expiresAt };
}

export async function registerUser(input: RegisterInput) {
  const emailNormalized = normalizeEmail(input.email);
  const passwordHash = await argon2.hash(input.password, passwordHashOptions);

  try {
    return await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          emailNormalized,
          passwordHash,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
        })
        .returning({
          id: users.id,
          email: users.emailNormalized,
          firstName: users.firstName,
          lastName: users.lastName,
        });

      if (!user) throw new Error("User insert did not return a row.");

      const token = createSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
      await tx.insert(sessions).values({
        userId: user.id,
        tokenHash: hashSessionToken(token),
        expiresAt,
      });
      return { user, token, expiresAt };
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new AppError("An account with this email already exists.", 409);
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput, existingToken: string | null) {
  const emailNormalized = normalizeEmail(input.email);
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.emailNormalized, emailNormalized), eq(users.isActive, true)))
    .limit(1);

  const validPassword = user
    ? await argon2.verify(user.passwordHash, input.password)
    : await argon2.verify(
        "$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHQ$MDEyMzQ1Njc4OWFiY2RlZg",
        input.password,
      ).catch(() => false);

  if (!user || !validPassword) {
    throw new AppError("Invalid email or password.", 401);
  }

  if (existingToken) {
    await db.update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.tokenHash, hashSessionToken(existingToken)), isNull(sessions.revokedAt)));
  }

  const session = await createSession(user.id);
  return {
    user: {
      id: user.id,
      email: user.emailNormalized,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    ...session,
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
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(
      eq(sessions.tokenHash, hashSessionToken(token)),
      gt(sessions.expiresAt, new Date()),
      isNull(sessions.revokedAt),
      eq(users.isActive, true),
    ))
    .limit(1);

  if (result) {
    await db.update(sessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(sessions.id, result.sessionId));
  }

  return result ? {
    id: result.userId,
    email: result.email,
    firstName: result.firstName,
    lastName: result.lastName,
  } : null;
}

export async function revokeSession(token: string): Promise<void> {
  await db.update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.tokenHash, hashSessionToken(token)), isNull(sessions.revokedAt)));
}
