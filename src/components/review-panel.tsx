import type { DbActor } from "@/db/context";
import { reviewList } from "@/modules/campaign-workflow/submissions";
import { MetricsForm } from "./metrics-form";
import { ActionForm } from "./action-form";
import { Card } from "./ui";
export async function ReviewPanel({
  actor,
  id,
}: {
  actor: DbActor;
  id: string;
}) {
  const posts = await reviewList(actor, id);
  return (
    <section>
      <h2>게시물 검수·일일 성과</h2>
      {!posts.length && <p>제출된 게시물이 없습니다.</p>}
      <div className="records">
        {posts.map((p) => (
          <Card key={p.id}>
            <h2>{p.handle}</h2>
            <a href={p.url} rel="noreferrer">
              게시물 확인
            </a>
            <p>
              {p.status === "passed"
                ? "검수 완료"
                : p.status === "pending"
                  ? "검수 대기"
                  : "수정 요청"}{" "}
              · 도달 {p.reach ?? 0}
            </p>
            {p.status === "pending" && (
              <>
                <ActionForm
                  url={`/api/admin/campaigns/${id}/submissions/${p.id}/review`}
                  label="#PR 표기 확인·승인"
                  constants={{ decision: "approved" }}
                />
                <ActionForm
                  url={`/api/admin/campaigns/${id}/submissions/${p.id}/review`}
                  label="수정 요청"
                  constants={{ decision: "revision_requested" }}
                  fields={[
                    { name: "reviewNote", label: "수정 사유", required: true },
                  ]}
                />
              </>
            )}
          </Card>
        ))}
      </div>
      {!!posts.length && (
        <MetricsForm
          id={id}
          posts={posts.map((p) => ({ id: p.id, handle: p.handle }))}
        />
      )}
    </section>
  );
}
