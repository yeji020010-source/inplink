import "server-only";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { withDbContext, appendAuditLog, type DbActor } from "../../db/context";
import { AccessError } from "../auth-access/service";
import { decryptPii } from "../pii-vault/crypto";
import { assertValidAssignmentTransition } from "./state-machine";
import type { assignmentStatus } from "../../db/schema/enums";

export const stageLabels: Record<string, string> = {
  proposed: "제안됨",
  approved: "승인 완료",
  rejected: "교체 요청",
  awaiting_fulfillment: "발송·예약 대기",
  fulfilled: "발송·예약 완료",
  overdue: "기한 경과",
  uploaded: "업로드 완료",
  cancelled: "취소",
};
type Step = (typeof assignmentStatus.enumValues)[number];
const eligible = sql`('approved','awaiting_fulfillment','fulfilled','uploaded','overdue')`;
const key = z.object({ idempotencyKey: z.uuid() });
type Note = {
  id: string;
  tracking: string | null;
  memo: string;
  comment: string | null;
  author: string;
  at: string;
};
export function progress(
  actor: DbActor,
  campaign: string,
  stage?: string | null,
) {
  z.uuid().parse(campaign);
  return withDbContext(actor, async (tx) => {
    const [c] = (
      await tx.execute<{ id: string; title: string }>(
        sql`select id,title from campaigns where id=${campaign}`,
      )
    ).rows;
    if (!c) throw new AccessError(404);
    const result = await tx.execute<{
      id: string;
      handle: string;
      status: Step;
      notes: Note[];
    }>(
      sql`select a.id,p.handle,a.status,coalesce((select jsonb_agg(jsonb_build_object('id',n.id,'tracking',n.tracking_number,'memo',n.note_text,'comment',n.internal_comment,'author',n.author_user_id,'at',n.created_at) order by n.created_at desc) from brand_notes n where n.seeding_assignment_id=a.id),'[]') notes from seeding_assignments a join influencer_profiles p on p.id=a.influencer_profile_id where a.campaign_id=${campaign} and a.status in ${eligible} order by a.display_order,a.id`,
    );
    const summaryCounts: Record<string, number> = {};
    for (const row of result.rows)
      summaryCounts[row.status] = (summaryCounts[row.status] ?? 0) + 1;
    return {
      campaign: c,
      summaryCounts,
      items: result.rows.filter(
        (r) =>
          !stage ||
          stage === "all" ||
          r.status ===
            (stage === "fulfillment_pending" ? "awaiting_fulfillment" : stage),
      ),
    };
  });
}
export function writeNote(
  actor: DbActor,
  campaign: string,
  assignment: string,
  input: unknown,
) {
  const v = key
    .extend({
      trackingNumber: z.string().trim().max(100).optional(),
      deliveryMemo: z.string().trim().max(1000).optional(),
      internalComment: z.string().trim().max(1000).optional(),
    })
    .refine((v) => !!(v.trackingNumber || v.deliveryMemo || v.internalComment))
    .parse(input);
  z.uuid().parse(campaign);
  z.uuid().parse(assignment);
  return withDbContext(actor, async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${campaign},2))`,
    );
    const [a] = (
      await tx.execute(
        sql`select status from seeding_assignments where id=${assignment} and campaign_id=${campaign} and tenant_id=${actor.tenantId}`,
      )
    ).rows;
    if (!a) throw new AccessError(404);
    if (["proposed", "rejected", "cancelled"].includes(String(a.status)))
      throw new AccessError(409);
    const existing = await tx.execute(
      sql`select id from brand_notes where seeding_assignment_id=${assignment} and idempotency_key=${v.idempotencyKey}`,
    );
    if (existing.rowCount)
      return { note: existing.rows[0], idempotentReplay: true };
    const {
      rows: [note],
    } = await tx.execute<{ id: string }>(
      sql`insert into brand_notes(seeding_assignment_id,tenant_id,author_user_id,tracking_number,note_text,internal_comment,idempotency_key) values(${assignment},${actor.tenantId},${actor.userId},${v.trackingNumber || null},${v.deliveryMemo ?? ""},${v.internalComment ?? null},${v.idempotencyKey}) returning id`,
    );
    await appendAuditLog(tx, {
      actorUserId: actor.userId,
      actorRole: "brand",
      tenantId: actor.tenantId,
      action: "note.save",
      targetTable: "brand_notes",
      targetId: note.id,
    });
    return { note, idempotentReplay: false };
  });
}
export function setStage(
  actor: DbActor,
  campaign: string,
  assignment: string,
  input: unknown,
) {
  const v = key
    .extend({
      targetStatus: z.enum([
        "fulfillment_pending",
        "awaiting_fulfillment",
        "fulfilled",
        "overdue",
      ]),
      note: z.string().max(1000).optional(),
    })
    .parse(input);
  const target =
    v.targetStatus === "fulfillment_pending"
      ? "awaiting_fulfillment"
      : v.targetStatus;
  z.uuid().parse(campaign);
  z.uuid().parse(assignment);
  return withDbContext(actor, async (tx) => {
    const [a] = (
      await tx.execute<{ status: Step }>(
        sql`select status from seeding_assignments where id=${assignment} and campaign_id=${campaign} for update`,
      )
    ).rows;
    if (!a) throw new AccessError(404);
    const existing = await tx.execute(
      sql`select id from audit_logs where target_id=${assignment} and action='stage.update' and metadata->>'key'=${v.idempotencyKey} and metadata->>'target'=${target}`,
    );
    if (existing.rowCount) return { status: target, idempotentReplay: true };
    try {
      assertValidAssignmentTransition(a.status, target);
    } catch {
      throw new AccessError(409);
    }
    await tx.execute(
      sql`update seeding_assignments set status=${target},updated_at=now() where id=${assignment}`,
    );
    await appendAuditLog(tx, {
      actorUserId: actor.userId,
      actorRole: "admin",
      action: "stage.update",
      targetTable: "seeding_assignments",
      targetId: assignment,
      metadata: { key: v.idempotencyKey, target, note: v.note },
    });
    return { status: target, idempotentReplay: false };
  });
}
export function acknowledge(actor: DbActor, campaign: string, input: unknown) {
  z.uuid().parse(campaign);
  const v = key
    .extend({ assignmentIds: z.array(z.uuid()).max(500).optional() })
    .parse(input);
  return withDbContext(actor, async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${campaign},2))`,
    );
    if (
      !(await tx.execute(sql`select id from campaigns where id=${campaign}`))
        .rowCount
    )
      throw new AccessError(404);
    const old = await tx.execute(
      sql`select metadata from audit_logs where action='notes.ack' and target_id=${campaign} and metadata->>'key'=${v.idempotencyKey}`,
    );
    if (old.rowCount) return { acknowledgedCount: 0 };
    const ids = sql`select id from seeding_assignments where campaign_id=${campaign}`;
    const filtered = v.assignmentIds
      ? sql`and seeding_assignment_id in (select jsonb_array_elements_text(${JSON.stringify(v.assignmentIds)}::jsonb)::uuid)`
      : sql.empty();
    const changed = await tx.execute(
      sql`update brand_notes set acknowledged_at=now() where acknowledged_at is null and seeding_assignment_id in (${ids}) ${filtered}`,
    );
    await tx.execute(
      sql`update campaigns set has_unread_brand_update=exists(select 1 from brand_notes where acknowledged_at is null and seeding_assignment_id in (${ids})) where id=${campaign}`,
    );
    await appendAuditLog(tx, {
      actorUserId: actor.userId,
      actorRole: "admin",
      action: "notes.ack",
      targetTable: "campaigns",
      targetId: campaign,
      metadata: { key: v.idempotencyKey },
    });
    return { acknowledgedCount: changed.rowCount ?? 0 };
  });
}
export function shipping(
  actor: DbActor & { hasShippingAccess: boolean },
  q: URLSearchParams,
) {
  if (actor.role !== "admin" || !actor.hasShippingAccess)
    throw new AccessError(403);
  const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(100000)
      .parse(q.get("page") ?? 1),
    size = z.coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .parse(q.get("pageSize") ?? 20);
  const campaign = q.get("campaignId"),
    stage = q.get("stage");
  if (campaign) z.uuid().parse(campaign);
  const filter = sql`a.status in ('approved','awaiting_fulfillment','fulfilled') ${campaign ? sql`and a.campaign_id=${campaign}` : sql.empty()} ${stage && stage !== "all" ? sql`and a.status::text=${stage}` : sql.empty()}`;
  return withDbContext(actor, async (tx) => {
    const {
      rows: [total],
    } = await tx.execute<{ count: number }>(
      sql`select count(*)::int as count from seeding_assignments a where ${filter}`,
    );
    const selected = await tx.execute<{
      id: string;
      profile: string;
      handle: string;
      status: Step;
      title: string;
    }>(
      sql`select a.id,a.influencer_profile_id as profile,p.handle,a.status,c.title from seeding_assignments a join campaigns c on c.id=a.campaign_id join influencer_profiles p on p.id=a.influencer_profile_id where ${filter} order by a.id limit ${size} offset ${(page - 1) * size}`,
    );
    const items = [];
    for (const row of selected.rows) {
      const [v] = (
        await tx.execute<{
          legal_name_enc: string;
          phone_enc: string;
          postal_code_enc: string;
          address_enc: string;
        }>(
          sql`select legal_name_enc,phone_enc,postal_code_enc,address_enc from pickly_private.shipping_read(${row.profile})`,
        )
      ).rows;
      let address = v ? decryptPii(v.address_enc) : "";
      if (address.startsWith("{")) {
        const parsed = JSON.parse(address);
        address = [parsed.prefecture, parsed.addressLine1, parsed.addressLine2]
          .filter(Boolean)
          .join(" ");
      }
      items.push({
        ...row,
        pii: v
          ? {
              name: decryptPii(v.legal_name_enc),
              phone: decryptPii(v.phone_enc),
              postal: decryptPii(v.postal_code_enc),
              address,
            }
          : null,
      });
      if (v)
        await appendAuditLog(tx, {
          actorUserId: actor.userId,
          actorRole: "admin",
          action: "VIEW_INFLUENCER_PII",
          targetTable: "seeding_assignments",
          targetId: row.id,
        });
    }
    return { items, totalCount: total.count };
  });
}
