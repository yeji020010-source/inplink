import Link from "next/link";
import { guardPage } from "@/modules/auth-access/guards";
import { dashboard } from "@/modules/reporting-analytics/report";
import { stageLabels } from "@/modules/campaign-workflow/progress";
import { Card, Badge } from "@/components/ui";
import { ReportPanel } from "@/components/report-panel";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ campaignId?: string }>;
}) {
  const actor = await guardPage("brand", "ko"),
    { campaignId } = await searchParams;
  const data = await dashboard(actor, campaignId),
    s = data.summary,
    m = s.cumulativeMetrics;
  const selected = data.campaigns.find((c) => c.id === campaignId);
  return (
    <>
      <h1>일일 대시보드</h1>
      <form className="record-form">
        <label>
          캠페인 선택
          <select name="campaignId" defaultValue={campaignId}>
            <option value="">전체 캠페인</option>
            {data.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <button className="button">조회</button>
      </form>
      {!data.campaigns.some((c) =>
        ["recruiting", "in_progress"].includes(c.status),
      ) && (
        <p>
          진행 중인 캠페인이 없습니다.{" "}
          <Link href="/ko/brand/campaigns/new">새 캠페인 의뢰</Link>
        </p>
      )}
      <div className="metric-grid">
        {Object.entries({
          "오늘 게시물": s.todayPostsCount,
          "미게시 인원": s.unpostedCount,
          "누적 도달": m.reach,
          "누적 저장": m.saves,
          "누적 댓글": m.comments,
          "누적 조회수": m.views,
        }).map(([k, v]) => (
          <Card key={k}>
            <h2>{k}</h2>
            <strong>{v.toLocaleString("ko-KR")}</strong>
          </Card>
        ))}
      </div>
      <h2>배송·방문 진행 현황</h2>
      <p>
        {Object.entries(s.fulfillmentCounts)
          .map(
            ([k, v]) =>
              `${stageLabels[k === "fulfillmentPending" ? "awaiting_fulfillment" : k]} ${v}`,
          )
          .join(" · ")}
      </p>
      <h2>오늘의 게시물</h2>
      {data.todayPosts.map((p) => (
        <p key={p.assignmentId + p.publishedAt}>
          <a href={p.url} rel="noreferrer">
            {p.handle} 게시물
          </a>{" "}
          ·{" "}
          {new Date(p.publishedAt).toLocaleTimeString("ko-KR", {
            timeZone: "Asia/Seoul",
          })}
        </p>
      ))}
      {!data.todayPosts.length && <p>오늘 등록된 게시물이 없습니다.</p>}
      <h2>미게시 인원</h2>
      {data.unpostedAssignments.map((a) => (
        <p key={a.assignmentId}>
          <Badge>{stageLabels[a.stage]}</Badge>{" "}
          <Link href={`/ko/brand/campaigns/${a.campaignId}`}>
            {a.handle} · 캠페인 상세
          </Link>
        </p>
      ))}
      {!s.unpostedCount && <p>미게시 인원이 없습니다.</p>}
      {selected && (
        <ReportPanel
          data={{ campaign: selected, rows: data.rows, totals: m }}
        />
      )}
    </>
  );
}
