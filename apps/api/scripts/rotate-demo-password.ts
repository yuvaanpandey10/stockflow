import argon2 from "argon2";
import postgres from "postgres";
import { env } from "../src/config/env.js";

const confirmation = "SEED_ONLY_IN_ISOLATED_STOCKFLOW_DEMO";
const databaseName = "stockflow_demo";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} must be configured.`);
  return value;
}

async function main(): Promise<void> {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  if (env.NODE_ENV !== "production") {
    throw new Error(
      "Demo credential rotation must run in the hosted demo environment.",
    );
  }
  if (process.env.DEMO_SEED_CONFIRMATION !== confirmation) {
    throw new Error("Demo database confirmation is missing.");
  }

  const databaseUrl = new URL(env.DATABASE_URL);
  const configuredHost = required("DEMO_SEED_DATABASE_HOST").toLowerCase();
  if (
    decodeURIComponent(databaseUrl.pathname.slice(1)) !== databaseName ||
    process.env.DEMO_SEED_DATABASE_NAME !== databaseName ||
    databaseUrl.hostname.toLowerCase() !== configuredHost
  ) {
    throw new Error(
      "Refusing to rotate credentials outside the isolated demo database.",
    );
  }

  const email = required("DEMO_ACCOUNT_EMAIL").toLowerCase();
  const password = required("DEMO_ACCOUNT_PASSWORD");
  if (password.length < 16 || password.length > 128) {
    throw new Error(
      "DEMO_ACCOUNT_PASSWORD must contain 16 to 128 characters.",
    );
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
  const client = postgres(env.DATABASE_URL, { max: 1, connect_timeout: 10 });

  try {
    await client.begin(async (tx) => {
      const [user] = await tx`
        UPDATE users
        SET password_hash = ${passwordHash}, updated_at = now()
        WHERE email_normalized = ${email} AND is_active = true
        RETURNING id
      `;
      if (!user) throw new Error("The active demo account was not found.");

      await tx`
        UPDATE sessions
        SET revoked_at = now()
        WHERE user_id = ${user.id} AND revoked_at IS NULL
      `;
    });
    console.info("Demo account password rotated; existing sessions revoked.");
  } finally {
    await client.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(
    "Demo credential rotation failed.",
    error instanceof Error ? error.message : "Unknown error.",
  );
  process.exitCode = 1;
});
