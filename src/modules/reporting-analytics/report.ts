import "server-only";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { withDbContext, type DbActor } from "../../db/context";
import { AccessError } from "../auth-access/service";
import { stageLabels } from "../campaign-workflow/progress";

type Row = {
  assignmentId: string;
  campaignId: string;
  handle: string;
  platform: string;
  stage: string;
  updatedAt: string;
  url: string | null;
  pr: string | null;
  submittedAt: string | null;
  reach: number;
  saves: number;
  comments: number;
  views: number;
  date: string | null;
};
export const seoulDay = (date: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(date);
const eligible = sql`('approved','awaiting_fulfillment','fulfilled','overdue','uploaded')`;
export async function dashboard(actor: DbActor, campaignId?: string | null) {
  if (actor.role !== "brand") throw new AccessError(403);
  if (campaignId) z.uuid().parse(campaignId);
  return withDbContext(actor, async (tx) => {
    const campaigns = (
      await tx.execute<{ id: string; title: string; status: string }>(
        sql`select id,title,status from campaigns where tenant_id=${actor.tenantId} order by created_at desc,id`,
      )
    ).rows;
    if (campaignId && !campaigns.some((c) => c.id === campaignId))
      throw new AccessError(404);
    const filter = campaignId
      ? sql`and a.campaign_id=${campaignId}`
      : sql.empty();
    const rows = (
      await tx.execute<Row>(sql`select a.id as "assignmentId",a.campaign_id as "campaignId",p.handle,p.primary_channel as platform,a.status as stage,a.updated_at as "updatedAt",s.post_url as url,s.pr_review_status as pr,s.submitted_at as "submittedAt",coalesce(m.reach_count,0) reach,coalesce(m.saves_count,0) saves,coalesce(m.comments_count,0) comments,coalesce(m.views_count,0) views,m.snapshot_date::text as date
      from seeding_assignments a join influencer_profiles p on p.id=a.influencer_profile_id
      left join lateral (select id,post_url,pr_review_status,submitted_at from content_submissions where seeding_assignment_id=a.id order by submitted_at desc,id desc limit 1) s on true
      left join lateral (select reach_count,saves_count,comments_count,views_count,snapshot_date from daily_metric_snapshots where content_submission_id=s.id order by snapshot_date desc limit 1) m on true
      where a.tenant_id=${actor.tenantId} and a.status in ${eligible} ${filter} order by a.status,a.updated_at desc,a.id`)
    ).rows;
    const todayPosts = (
      await tx.execute<{
        assignmentId: string;
        handle: string;
        url: string;
        publishedAt: string;
      }>(sql`select a.id as "assignmentId",p.handle,s.post_url as url,s.submitted_at as "publishedAt" from content_submissions s join seeding_assignments a on a.id=s.seeding_assignment_id join influencer_profiles p on p.id=a.influencer_profile_id
      where a.tenant_id=${actor.tenantId} and a.status in ${eligible} ${filter} and s.submitted_at>=date_trunc('day',now(),'Asia/Seoul') and s.submitted_at<date_trunc('day',now(),'Asia/Seoul')+interval '24 hours' order by s.submitted_at desc,a.id`)
    ).rows;
    const unpostedAssignments = rows.filter((r) => !r.url);
    const cumulativeMetrics = { reach: 0, saves: 0, comments: 0, views: 0 };
    const fulfillmentCounts: Record<string, number> = {
      approved: 0,
      fulfillmentPending: 0,
      fulfilled: 0,
      overdue: 0,
      uploaded: 0,
    };
    for (const row of rows) {
      for (const k of Object.keys(
        cumulativeMetrics,
      ) as (keyof typeof cumulativeMetrics)[])
        cumulativeMetrics[k] += row[k];
      fulfillmentCounts[
        row.stage === "awaiting_fulfillment" ? "fulfillmentPending" : row.stage
      ]++;
    }
    return {
      campaigns,
      selectedCampaignId: campaignId ?? null,
      summary: {
        todayPostsCount: todayPosts.length,
        unpostedCount: unpostedAssignments.length,
        cumulativeMetrics,
        fulfillmentCounts,
      },
      todayPosts,
      unpostedAssignments,
      rows,
    };
  });
}
export async function report(actor: DbActor, id: string) {
  const d = await dashboard(actor, id);
  return {
    campaign: d.campaigns.find((c) => c.id === id)!,
    rows: d.rows,
    totals: d.summary.cumulativeMetrics,
  };
}
export function csvCell(value: unknown) {
  let s = String(value ?? "");
  if (/^(?:[\t\r\n]|\s*[=+@-])/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function reportCsv(data: Awaited<ReturnType<typeof report>>) {
  const header = [
    "인플루언서 핸들",
    "플랫폼",
    "진행 상태",
    "게시물 URL",
    "PR 표기 검수",
    "도달",
    "저장",
    "댓글",
    "조회수",
    "지표 기준일",
  ];
  return (
    "\uFEFF" +
    [
      header,
      ...data.rows.map((r) => [
        r.handle,
        r.platform,
        stageLabels[r.stage],
        r.url,
        r.pr === "passed"
          ? "완료"
          : r.pr === "revision_requested"
            ? "수정 요청"
            : r.pr
              ? "대기"
              : "",
        r.reach,
        r.saves,
        r.comments,
        r.views,
        r.date,
      ]),
    ]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n") +
    "\r\n"
  );
}
