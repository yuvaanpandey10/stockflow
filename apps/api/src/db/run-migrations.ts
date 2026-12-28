import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { env } from "../config/env.js";

if (!env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required before the API can start.");
}

const client = postgres(env.DATABASE_URL, {
  max: 1,
  idle_timeout: 10,
  connect_timeout: 10,
});

try {
  await migrate(drizzle(client), {
    migrationsFolder: resolve(process.cwd(), "src/db/migrations"),
  });
  console.info("StockFlow database migrations are up to date.");
} finally {
  await client.end({ timeout: 5 });
}
