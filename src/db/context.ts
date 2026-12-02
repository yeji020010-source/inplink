import "server-only";
import { sql } from "drizzle-orm";
import { database } from "./index";
import { auditLogs } from "./schema";

export type DbActor = {
  userId: string;
  role: "brand" | "admin" | "influencer";
  tenantId: string | null;
};
export type DbTx = Parameters<
  Parameters<ReturnType<typeof database>["transaction"]>[0]
>[0];
const roleStatements = {
  brand: sql`set local role pickly_brand`,
  admin: sql`set local role pickly_admin`,
  influencer: sql`set local role pickly_influencer`,
};
export async function withDbContext<T>(
  actor: DbActor,
  fn: (tx: DbTx) => Promise<T>,
) {
  return database().transaction(async (tx) => {
    await tx.execute(roleStatements[actor.role]);
    await tx.execute(sql`select set_config('pickly.user_id', ${actor.userId}, true),
      set_config('pickly.tenant_id', ${actor.tenantId ?? ""}, true)`);
    const { rows } =
      await tx.execute(sql`select 1 from user_accounts where id = ${actor.userId}
      and role = ${actor.role} and tenant_id is not distinct from ${actor.tenantId}::uuid and is_active`);
    if (!rows.length) throw new Error("Access denied");
    return fn(tx);
  });
}
export function appendAuditLog(tx: DbTx, entry: typeof auditLogs.$inferInsert) {
  return tx.insert(auditLogs).values(entry);
}
