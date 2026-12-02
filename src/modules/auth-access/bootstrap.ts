import "server-only";
import type { Client } from "pg";
import { z } from "zod";

// Called with a migration-owner connection, never by a public route.
export async function bootstrapInitialAdmin(client: Client, email: string) {
  const normalized = z.email().parse(email.trim().toLowerCase());
  await client.query("begin");
  try {
    await client.query("lock table user_accounts in share row exclusive mode");
    const result = await client.query(
      "insert into user_accounts(email,role,preferred_locale,has_shipping_access) select $1,'admin','ko',true where not exists(select 1 from user_accounts where role='admin') returning id",
      [normalized],
    );
    if (!result.rowCount) throw new Error("An administrator already exists");
    await client.query("commit");
    return result.rows[0].id as string;
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}
