import type { report } from "@/modules/reporting-analytics/report";
import { stageLabels } from "@/modules/campaign-workflow/progress";
import { ExportReport } from "./export-report";
export function ReportPanel({
  data,
}: {
  data: Awaited<ReturnType<typeof report>>;
}) {
  return (
    <section className="report-panel">
      <h2>{data.campaign.title} 성과 리포트</h2>
      <p>
        도달 {data.totals.reach} · 저장 {data.totals.saves} · 댓글{" "}
        {data.totals.comments} · 조회수 {data.totals.views}
      </p>
      <ExportReport id={data.campaign.id} />
      {!data.rows.length ? (
        <p>리포트에 포함할 승인된 인플루언서가 없습니다.</p>
      ) : (
        <ul>
          {data.rows.map((r) => (
            <li key={r.assignmentId}>
              <strong>{r.handle}</strong> · {r.platform} ·{" "}
              {stageLabels[r.stage]}
              {r.url && (
                <a href={r.url} rel="noreferrer">
                  게시물 열기
                </a>
              )}
              <p>
                도달 {r.reach} · 저장 {r.saves} · 댓글 {r.comments} · 조회수{" "}
                {r.views} · 기준일 {r.date ?? "미입력"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
