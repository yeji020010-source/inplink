import { ActionForm } from "./action-form";
import { candidates } from "@/modules/ai-matching/recommendations";
import type { DbActor } from "@/db/context";
import { Card, Badge } from "./ui";
export async function CandidateList({
  actor,
  id,
  query,
}: {
  actor: DbActor;
  id: string;
  query: URLSearchParams;
}) {
  const result = await candidates(actor, id, query),
    base = "/api/brand/campaigns/" + id + "/candidates/";
  return (
    <section>
      <h2>후보 선별</h2>
      <form className="record-form">
        <label>
          정렬
          <select name="sort" defaultValue={query.get("sort") ?? "ai_score"}>
            <option value="ai_score">추천 점수순</option>
            <option value="completion_rate">게시 이행률순</option>
            <option value="followers">팔로워순</option>
          </select>
        </label>
        <label>
          신뢰 지표
          <select
            name="trustTier"
            defaultValue={query.get("trustTier") ?? "all"}
          >
            <option value="all">전체</option>
            <option value="high_trust">신뢰 우수</option>
            <option value="normal">일반</option>
            <option value="caution">주의 필요</option>
          </select>
        </label>
        <button>적용</button>
      </form>
      <div className="records">
        {result.candidates.map((c) => (
          <Card key={c.id}>
            <h2>{c.handle}</h2>
            <Badge>{c.trust.label}</Badge>
            <p>
              {c.isFallback ? "규칙 기반" : "AI 추천"} {c.fitScore}점 · 팔로워{" "}
              {c.followers}
            </p>
            <p>{c.summaryKo}</p>
            {c.status === "proposed" ? (
              <>
                <ActionForm
                  url={base + c.id + "/decision"}
                  constants={{ decision: "approve" }}
                  label="승인"
                />
                <ActionForm
                  url={base + c.id + "/decision"}
                  constants={{ decision: "reject" }}
                  label="교체 요청"
                  fields={[
                    {
                      name: "rejectionReason",
                      label: "교체 사유",
                      required: true,
                    },
                  ]}
                />
              </>
            ) : (
              <p>
                {c.status === "rejected" ? "교체 요청" : "승인 완료"}{" "}
                {c.rejection}
              </p>
            )}
          </Card>
        ))}
      </div>
      {!result.candidates.length && <p>조건에 맞는 후보가 없습니다.</p>}
    </section>
  );
}
