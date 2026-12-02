import { ReviewPanel } from "@/components/review-panel";
import { Fulfillment } from "@/components/fulfillment";
import { applicants } from "@/modules/influencer-pool/applications";
import { ActionForm } from "@/components/action-form";
import { guardPage } from "@/modules/auth-access/guards";
import { adminCampaign, listPeople } from "@/modules/influencer-pool/admin";
import { campaignLabels } from "@/modules/campaign-workflow/labels";
export default async function Page({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const actor = await guardPage("admin", "ko"),
    { campaignId } = await params;
  const [c, people, applications] = await Promise.all([
    adminCampaign(actor, campaignId),
    listPeople(actor),
    applicants(actor, campaignId),
  ]);
  const base = "/api/admin/campaigns/" + c.id;
  return (
    <>
      <h1>캠페인 상세</h1>
      <h2>{c.title}</h2>
      <p>
        {campaignLabels[c.status]} · 모집 {c.targetInfluencerCount}명
      </p>
      {c.status === "pending_payment" && (
        <ActionForm url={base + "/approve-deposit"} label="입금 승인" />
      )}
      {c.hasUnreadBrandUpdate && (
        <ActionForm
          url={base + "/notes/acknowledge"}
          label="브랜드 신규 메모/송장 업데이트 확인"
        />
      )}
      <h2>지원 목록</h2>
      {applications.map((a) => (
        <p key={a.id}>
          {a.handle} · {a.channel} · {a.followers}명 · 배송지{" "}
          {a.hasShippingAddress ? "등록" : "미등록"} · {a.message}
        </p>
      ))}
      {!applications.length && <p>아직 지원자가 없습니다.</p>}
      <ActionForm
        url={base + "/ai-recommendations"}
        label="AI 추천 생성 실행"
      />
      <h2>배정 후보</h2>
      <ul>
        {c.candidates.map((p) => (
          <li key={p.id}>
            {p.handle} · {p.status} {p.reason}
          </li>
        ))}
      </ul>
      {!c.candidates.length && <p>배정된 후보가 없습니다.</p>}
      {c.status === "recruiting" && (
        <ActionForm
          url={base + "/assignments"}
          label="후보 배정"
          fields={[
            {
              name: "influencerIds",
              label: "배정할 인플루언서",
              kind: "multi",
              required: true,
              options: people.map((p) => ({ value: p.id, label: p.handle })),
            },
          ]}
        />
      )}
      <Fulfillment actor={actor} id={c.id} />
      <ReviewPanel actor={actor} id={c.id} />
    </>
  );
}
