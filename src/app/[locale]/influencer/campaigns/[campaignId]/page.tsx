import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { guardPage } from "@/modules/auth-access/guards";
import { offers } from "@/modules/influencer-pool/applications";
export default async function Page({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const [c] = await offers(
    await guardPage("influencer", "ja"),
    (await params).campaignId,
  );
  return (
    <>
      <h1>募集案件の詳細</h1>
      <h2>{c.title}</h2>
      <p>{c.guideline}</p>
      <p>
        {c.hashtags.join(" ")} · {c.start} ～ {c.end}
      </p>
      {c.applied ? (
        <p>応募済みです。</p>
      ) : c.type === "product_shipping" && !c.address ? (
        <>
          <p>配送先情報の登録が必要です。</p>
          <Link href="/ja/influencer/profile">配送先を登録</Link>
        </>
      ) : (
        <ActionForm
          ja
          label="この案件に応募"
          url={`/api/influencer/campaigns/${c.id}/apply`}
          fields={[
            { name: "message", label: "応募メッセージ", kind: "textarea" },
          ]}
        />
      )}
    </>
  );
}
