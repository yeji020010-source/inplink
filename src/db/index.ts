import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

let pool: Pool | undefined;
export function database() {
  if (!process.env.DATABASE_URL)
    throw new Error("Database configuration is missing");
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 4000 });
  return drizzle(pool, { schema });
}

export async function closeDatabase() {
  await pool?.end();
  pool = undefined;
}
