import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../config/env.js";
import * as schema from "./schema/index.js";

if (!env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is required to initialize the StockFlow database client.",
  );
}

export const postgresClient = postgres(env.DATABASE_URL, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(postgresClient, { schema });

export async function closeDatabaseConnection(): Promise<void> {
  await postgresClient.end();
}
