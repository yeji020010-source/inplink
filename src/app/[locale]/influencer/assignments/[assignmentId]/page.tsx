import { assignments } from "@/modules/campaign-workflow/submissions";
import { guardPage } from "@/modules/auth-access/guards";
import { ActionForm } from "@/components/action-form";
export default async function Page({
  params,
}: {
  params: Promise<{ assignmentId: string }>;
}) {
  const [a] = await assignments(
    await guardPage("influencer", "ja"),
    (await params).assignmentId,
  );
  const base = "/api/influencer/assignments/" + a.id;
  return (
    <>
      <h1>担当案件の詳細</h1>
      <h2>{a.title}</h2>
      <p>{a.received ? "受取確認済み" : "受取未確認"}</p>
      {["approved", "awaiting_fulfillment", "fulfilled", "overdue"].includes(
        a.status,
      ) && (
        <>
          {!a.received && (
            <ActionForm ja url={base + "/receipt"} label="受取を確認" />
          )}
          {(!a.posts.length ||
            a.posts[0].prReviewStatus === "revision_requested") && (
            <ActionForm
              ja
              url={base + "/submissions"}
              label="投稿を報告"
              fields={[
                {
                  name: "postUrl",
                  label: "投稿URL",
                  kind: "url",
                  required: true,
                },
                ...(!a.received
                  ? [
                      {
                        name: "confirmReceipt",
                        label: "商品を受け取りました",
                        kind: "checkbox" as const,
                        required: true,
                      },
                    ]
                  : []),
              ]}
            />
          )}
        </>
      )}
      {a.posts.map((p) => (
        <p key={p.id}>
          <a href={p.postUrl} rel="noreferrer">
            {p.postUrl}
          </a>{" "}
          ·{" "}
          {p.prReviewStatus === "passed"
            ? "確認済み"
            : p.prReviewStatus === "pending"
              ? "確認待ち"
              : "修正依頼"}{" "}
          {p.reviewNote}
        </p>
      ))}
    </>
  );
}
