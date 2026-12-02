import { timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { database } from "@/db";
import { captureFailure } from "@/modules/operations/telemetry";

const headers = { "cache-control": "no-store" };
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ status: "unauthorized" }, { status: 401, headers });
  }
  try {
    await database().transaction(async (tx) => {
      await tx.execute(sql`set local role pickly_jobs`);
      await tx.execute(sql`select pickly_private.refresh_daily_rollups()`);
    });
    return Response.json({ status: "ok" }, { headers });
  } catch {
    await captureFailure("daily-rollup");
    return Response.json({ status: "failed" }, { status: 503, headers });
  }
}
