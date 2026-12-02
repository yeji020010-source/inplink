import { sql } from "drizzle-orm";
import { database } from "@/db";
import { productionConfigured } from "@/modules/operations/env";

export async function GET() {
  let db = false;
  try {
    const { rows } = await database().execute<{ ready: boolean }>(sql`
      select 1 = 1
        and not (select rolsuper or rolbypassrls or rolinherit from pg_roles where rolname=current_user)
        and pg_has_role(current_user,'pickly_admin','MEMBER')
        and pg_has_role(current_user,'pickly_brand','MEMBER')
        and pg_has_role(current_user,'pickly_influencer','MEMBER')
        and pg_has_role(current_user,'pickly_auth','MEMBER')
        and pg_has_role(current_user,'pickly_jobs','MEMBER')
        and exists (select 1 from pg_proc where proname='refresh_daily_rollups'
          and pronamespace=(select oid from pg_namespace where nspname='pickly_private'))
        as ready
    `);
    db = rows[0]?.ready === true;
  } catch {
    db = false;
  }
  const ready = db && productionConfigured();
  return Response.json(
    { status: ready ? "ok" : "degraded", timestamp: new Date().toISOString(), db },
    { status: ready ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
