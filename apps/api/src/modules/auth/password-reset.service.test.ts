import argon2 from "argon2";
import { createHash, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { db } from "../../db/client.js";
import { passwordResetTokens } from "../../db/schema/password-reset-tokens.js";
import { sessions } from "../../db/schema/sessions.js";
import { users } from "../../db/schema/users.js";
import { createSessionToken, hashSessionToken } from "./session-token.js";
import {
  requestPasswordReset,
  resetUserPassword,
} from "./password-reset.service.js";

const resetEmailState = vi.hoisted(() => ({
  token: null as string | null,
}));

vi.mock("./password-reset-email.js", () => ({
  sendPasswordResetEmail: async (_recipient: string, token: string) => {
    resetEmailState.token = token;
  },
}));

describe.runIf(process.env.RUN_DB_INTEGRATION === "true")(
  "password reset service integration",
  () => {
    it(
      "uses a single-use token and revokes all existing sessions",
      async () => {
        const email = `password-reset-${randomUUID()}@example.test`;
        const oldPassword = "StockFlow-old-password-123!";
        const newPassword = "StockFlow-new-password-456!";
        const [user] = await db
          .insert(users)
          .values({
            emailNormalized: email,
            passwordHash: await argon2.hash(oldPassword),
            firstName: "Password",
            lastName: "Reset",
          })
          .returning({ id: users.id });

        if (!user) throw new Error("Test user was not created.");

        const sessionToken = createSessionToken();
        const [session] = await db
          .insert(sessions)
          .values({
            userId: user.id,
            tokenHash: hashSessionToken(sessionToken),
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          })
          .returning({ id: sessions.id });

        if (!session) throw new Error("Test session was not created.");

        try {
          resetEmailState.token = null;
          await requestPasswordReset(email);
          const resetToken = resetEmailState.token;
          if (!resetToken) throw new Error("Reset email was not sent.");
          expect(resetToken).toMatch(/^[a-f0-9]{64}$/);

          await resetUserPassword(resetToken, newPassword);

          const [updatedUser] = await db
            .select({ passwordHash: users.passwordHash })
            .from(users)
            .where(eq(users.id, user.id))
            .limit(1);
          if (!updatedUser) throw new Error("Password was not updated.");
          expect(
            await argon2.verify(updatedUser.passwordHash, newPassword),
          ).toBe(true);

          const [updatedSession] = await db
            .select({ revokedAt: sessions.revokedAt })
            .from(sessions)
            .where(eq(sessions.id, session.id))
            .limit(1);
          expect(updatedSession?.revokedAt).toBeInstanceOf(Date);

          await expect(
            resetUserPassword(resetToken, "Another-new-password-789!"),
          ).rejects.toThrow("invalid or expired");
        } finally {
          await db.delete(users).where(eq(users.id, user.id));
        }
      },
    );

    it("does not accept an expired reset token", async () => {
      const email = `password-expired-${randomUUID()}@example.test`;
      const [user] = await db
        .insert(users)
        .values({
          emailNormalized: email,
          passwordHash: await argon2.hash("StockFlow-old-password-123!"),
          firstName: "Expired",
          lastName: "Token",
        })
        .returning({ id: users.id });

      if (!user) throw new Error("Test user was not created.");

      const expiredToken = "a".repeat(64);
      try {
        await db.insert(passwordResetTokens).values({
          userId: user.id,
          tokenHash: createHash("sha256").update(expiredToken).digest("hex"),
          expiresAt: new Date(Date.now() - 60 * 1000),
        });

        await expect(
          resetUserPassword(expiredToken, "StockFlow-new-password-456!"),
        ).rejects.toThrow("invalid or expired");
      } finally {
        await db.delete(users).where(eq(users.id, user.id));
      }
    });
  },
);
