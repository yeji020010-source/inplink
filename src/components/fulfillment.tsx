import { ActionForm } from "./action-form";
import { Card } from "./ui";
import { progress, stageLabels } from "@/modules/campaign-workflow/progress";
import type { DbActor } from "@/db/context";
export async function Fulfillment({
  actor,
  id,
}: {
  actor: DbActor;
  id: string;
}) {
  const { items } = await progress(actor, id);
  return (
    <section>
      <h2>시딩 진행 현황</h2>
      {!items.length && <p>승인된 배정이 없습니다.</p>}
      <div className="records">
        {items.map((a) => (
          <Card key={a.id}>
            <h2>
              {a.handle} · {stageLabels[a.status]}
            </h2>
            {a.notes.map((n) => (
              <p key={n.id}>
                {new Date(n.at).toLocaleString("ko-KR", {
                  timeZone: "Asia/Seoul",
                })}{" "}
                · {n.author} · {n.tracking} {n.memo} {n.comment}
              </p>
            ))}
            {actor.role === "brand" ? (
              <ActionForm
                url={`/api/brand/campaigns/${id}/assignments/${a.id}/notes`}
                label="송장·메모 저장"
                fields={[
                  { name: "trackingNumber", label: "송장 번호" },
                  { name: "deliveryMemo", label: "배송·방문 메모" },
                  { name: "internalComment", label: "내부 코멘트" },
                ]}
              />
            ) : (
              a.status !== "uploaded" && (
                <ActionForm
                  method="PATCH"
                  url={`/api/admin/campaigns/${id}/assignments/${a.id}/status`}
                  label="단계 변경"
                  fields={[
                    {
                      name: "targetStatus",
                      label: "다음 단계",
                      kind: "select",
                      options: ["awaiting_fulfillment", "fulfilled", "overdue"]
                        .filter((s) => s !== a.status)
                        .map((s) => ({ value: s, label: stageLabels[s] })),
                    },
                  ]}
                />
              )
            )}
          </Card>
        ))}
      </div>
    </section>
  );
}
