import "server-only";
import { sql } from "drizzle-orm";
import { z } from "zod";
import {
  withDbContext,
  appendAuditLog,
  type DbActor,
  type DbTx,
} from "../../db/context";
import { AccessError } from "../auth-access/service";
const key = z.object({ idempotencyKey: z.uuid() });
type Post = {
  id: string;
  postUrl: string;
  prReviewStatus: string;
  reviewNote: string | null;
  submittedAt: string;
};
const postInfo = sql`jsonb_build_object('id',s.id,'postUrl',s.post_url,'prReviewStatus',s.pr_review_status,'reviewNote',s.pr_review_note,'submittedAt',s.submitted_at)`;
export function assignments(
  actor: DbActor,
  id?: string,
  status?: string | null,
) {
  if (id) z.uuid().parse(id);
  return withDbContext(actor, async (tx) => {
    const rows = (
      await tx.execute<{
        id: string;
        title: string;
        status: string;
        received: string | null;
        posts: Post[];
      }>(
        sql`select a.id,coalesce(c.title,'キャンペーン') title,a.status,a.received_confirmed_at as received,coalesce((select jsonb_agg(${postInfo} order by s.submitted_at desc) from content_submissions s where s.seeding_assignment_id=a.id),'[]') posts from seeding_assignments a join influencer_profiles p on p.id=a.influencer_profile_id left join campaigns c on c.id=a.campaign_id where p.user_account_id=${actor.userId} ${id ? sql`and a.id=${id}` : sql.empty()} ${status ? sql`and a.status::text=${status}` : sql.empty()} order by a.updated_at desc`,
      )
    ).rows;
    if (id && !rows.length) throw new AccessError(404);
    return rows;
  });
}
async function ownAssignment(tx: DbTx, actor: DbActor, id: string) {
  z.uuid().parse(id);
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${id},3))`,
  );
  const [a] = (
    await tx.execute<{
      status: string;
      tenant_id: string;
      received_confirmed_at: string | null;
    }>(
      sql`select a.status,a.tenant_id,a.received_confirmed_at from seeding_assignments a join influencer_profiles p on p.id=a.influencer_profile_id where a.id=${id} and p.user_account_id=${actor.userId}`,
    )
  ).rows;
  if (!a) throw new AccessError(404);
  return a;
}
async function received(
  tx: DbTx,
  actor: DbActor,
  id: string,
  status: string,
  wasReceived: boolean,
) {
  if (
    !["approved", "awaiting_fulfillment", "fulfilled", "overdue"].includes(
      status,
    )
  )
    throw new AccessError(409);
  if (wasReceived) return;
  const result = await tx.execute(
    sql`update seeding_assignments set received_confirmed_at=now(),status='fulfilled',updated_at=now() where id=${id} and received_confirmed_at is null`,
  );
  if (!result.rowCount) throw new AccessError(409);
  await appendAuditLog(tx, {
    actorRole: actor.role,
    actorUserId: actor.userId,
    action: "receipt.confirm",
    targetTable: "seeding_assignments",
    targetId: id,
  });
}
export function receipt(actor: DbActor, id: string, input: unknown) {
  key.parse(input);
  return withDbContext(actor, async (tx) => {
    const a = await ownAssignment(tx, actor, id);
    if (a.received_confirmed_at) return { id, idempotentReplay: true };
    await received(tx, actor, id, a.status, false);
    return { id, idempotentReplay: false };
  });
}
export function submitPost(actor: DbActor, id: string, input: unknown) {
  const v = key
    .extend({
      postUrl: z.url({ protocol: /^https?$/ }).max(500),
      confirmReceipt: z.boolean().optional(),
    })
    .parse(input);
  return withDbContext(actor, async (tx) => {
    const a = await ownAssignment(tx, actor, id);
    const retry = await tx.execute(
      sql`select id from content_submissions where seeding_assignment_id=${id} and idempotency_key=${v.idempotencyKey}`,
    );
    if (retry.rowCount)
      return { submission: retry.rows[0], idempotentReplay: true };
    if (!a.received_confirmed_at && !v.confirmReceipt)
      throw new AccessError(400, "RECEIPT_CONFIRMATION_REQUIRED");
    await received(tx, actor, id, a.status, !!a.received_confirmed_at);
    const last = await tx.execute(
      sql`select pr_review_status from content_submissions where seeding_assignment_id=${id} order by submitted_at desc,id desc limit 1`,
    );
    if (last.rowCount && last.rows[0].pr_review_status !== "revision_requested")
      throw new AccessError(409);
    const {
      rows: [post],
    } = await tx.execute<{ id: string }>(
      sql`insert into content_submissions(seeding_assignment_id,tenant_id,post_url,idempotency_key) values(${id},${a.tenant_id},${v.postUrl},${v.idempotencyKey}) returning id`,
    );
    await appendAuditLog(tx, {
      actorRole: actor.role,
      actorUserId: actor.userId,
      action: "post.submit",
      targetTable: "content_submissions",
      targetId: post.id,
    });
    return { submission: post, idempotentReplay: false };
  });
}
const metricCount = z.number().int().min(0).max(2147483647);
const metric = z.object({
  metricDate: z.iso
    .date()
    .refine(
      (v) =>
        v <=
        new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(
          new Date(),
        ),
    ),
  reachCount: metricCount,
  saveCount: metricCount,
  commentCount: metricCount,
  viewCount: metricCount,
  likeCount: metricCount.optional(),
});
async function saveMetric(
  tx: DbTx,
  actor: DbActor,
  campaign: string,
  id: string,
  m: z.infer<typeof metric>,
) {
  const result =
    await tx.execute(sql`insert into daily_metric_snapshots(content_submission_id,tenant_id,snapshot_date,views_count,reach_count,saves_count,comments_count,likes_count,recorded_by_user_id)
    select s.id,s.tenant_id,${m.metricDate},${m.viewCount},${m.reachCount},${m.saveCount},${m.commentCount},${m.likeCount ?? 0},${actor.userId} from content_submissions s join seeding_assignments a on a.id=s.seeding_assignment_id where s.id=${id} and a.campaign_id=${campaign}
    on conflict(content_submission_id,snapshot_date) do update set views_count=excluded.views_count,reach_count=excluded.reach_count,saves_count=excluded.saves_count,comments_count=excluded.comments_count,likes_count=excluded.likes_count,recorded_by_user_id=excluded.recorded_by_user_id,updated_at=now()`);
  if (!result.rowCount) throw new AccessError(404);
}
export function reviewList(
  actor: DbActor,
  campaign: string,
  filter?: string | null,
) {
  z.uuid().parse(campaign);
  return withDbContext(
    actor,
    async (tx) =>
      (
        await tx.execute<{
          id: string;
          handle: string;
          url: string;
          status: string;
          note: string | null;
          reach: number | null;
        }>(
          sql`select s.id,p.handle,s.post_url url,s.pr_review_status status,s.pr_review_note note,(select m.reach_count from daily_metric_snapshots m where m.content_submission_id=s.id order by m.snapshot_date desc limit 1) reach from content_submissions s join seeding_assignments a on a.id=s.seeding_assignment_id join influencer_profiles p on p.id=a.influencer_profile_id where a.campaign_id=${campaign} ${filter && filter !== "all" ? sql`and s.pr_review_status::text=${filter === "approved" ? "passed" : filter}` : sql.empty()} order by s.submitted_at desc,s.id desc`,
        )
      ).rows,
  );
}
export function review(
  actor: DbActor,
  campaign: string,
  id: string,
  input: unknown,
) {
  z.uuid().parse(campaign);
  z.uuid().parse(id);
  const v = key
    .extend({
      decision: z.enum(["approved", "revision_requested"]),
      reviewNote: z.string().trim().max(2000).optional(),
      metrics: metric.optional(),
    })
    .refine((v) => v.decision === "approved" || !!v.reviewNote)
    .parse(input);
  return withDbContext(actor, async (tx) => {
    const [s] = (
      await tx.execute<{
        assignment: string;
        profile: string;
        status: string;
        review: string;
      }>(
        sql`select a.id assignment,a.influencer_profile_id profile,a.status,s.pr_review_status review from content_submissions s join seeding_assignments a on a.id=s.seeding_assignment_id where a.campaign_id=${campaign} and s.id=${id} for update of a,s`,
      )
    ).rows;
    if (!s) throw new AccessError(404);
    const old = await tx.execute(
      sql`select id from audit_logs where action='post.review' and target_id=${id} and metadata->>'key'=${v.idempotencyKey}`,
    );
    if (old.rowCount) return { id, idempotentReplay: true };
    if (s.review !== "pending" || !["fulfilled", "overdue"].includes(s.status))
      throw new AccessError(409);
    const status = v.decision === "approved" ? "passed" : "revision_requested";
    await tx.execute(
      sql`update content_submissions set pr_review_status=${status},pr_review_note=${v.reviewNote ?? null},reviewed_at=now(),reviewed_by_user_id=${actor.userId},updated_at=now() where id=${id}`,
    );
    if (status === "passed") {
      await tx.execute(
        sql`update seeding_assignments set status='uploaded',uploaded_at=coalesce(uploaded_at,now()),updated_at=now() where id=${s.assignment}`,
      );
      await tx.execute(
        sql`update influencer_profiles set completed_campaigns_count=completed_campaigns_count+1,assigned_campaigns_count=greatest(assigned_campaigns_count,completed_campaigns_count+1+no_show_count),fulfillment_rate=round(100.0*(completed_campaigns_count+1)/greatest(assigned_campaigns_count,completed_campaigns_count+1+no_show_count),2),updated_at=now() where id=${s.profile}`,
      );
    }
    if (v.metrics) await saveMetric(tx, actor, campaign, id, v.metrics);
    await appendAuditLog(tx, {
      actorRole: "admin",
      actorUserId: actor.userId,
      action: "post.review",
      targetTable: "content_submissions",
      targetId: id,
      metadata: { key: v.idempotencyKey, decision: v.decision },
    });
    return { id, idempotentReplay: false };
  });
}
export function metrics(actor: DbActor, campaign: string, input: unknown) {
  z.uuid().parse(campaign);
  const v = key
    .extend({
      items: z
        .array(metric.extend({ contentSubmissionId: z.uuid() }))
        .min(1)
        .max(500),
    })
    .parse(input);
  return withDbContext(actor, async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${campaign},4))`,
    );
    const old = await tx.execute(
      sql`select id from audit_logs where action='metrics.save' and target_id=${campaign} and metadata->>'key'=${v.idempotencyKey}`,
    );
    if (old.rowCount) return { count: v.items.length, idempotentReplay: true };
    for (const item of v.items)
      await saveMetric(tx, actor, campaign, item.contentSubmissionId, item);
    await appendAuditLog(tx, {
      actorRole: "admin",
      actorUserId: actor.userId,
      action: "metrics.save",
      targetTable: "campaigns",
      targetId: campaign,
      metadata: { key: v.idempotencyKey, count: v.items.length },
    });
    return { count: v.items.length, idempotentReplay: false };
  });
}
