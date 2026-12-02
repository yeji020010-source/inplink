import Link from "next/link";
import { Card } from "@/components/ui";
import { guardPage } from "@/modules/auth-access/guards";
import { offers } from "@/modules/influencer-pool/applications";
export default async function Page() {
  const rows = await offers(await guardPage("influencer", "ja"));
  return (
    <>
      <h1>募集案件</h1>
      <div className="records">
        {rows.map((c) => (
          <Card key={c.id}>
            <h2>
              <Link href={`/ja/influencer/campaigns/${c.id}`}>{c.title}</Link>
            </h2>
            <p>
              {c.type === "product_shipping" ? "商品配送" : "店舗訪問"} ·{" "}
              {c.channel} · {c.count}名
            </p>
            <p>
              {c.start} ～ {c.end}
            </p>
            {c.applied && <strong>応募済み</strong>}
          </Card>
        ))}
      </div>
      {!rows.length && <p>現在募集中のキャンペーンはありません。</p>}
      <Link href="/ja/influencer/profile">プロフィール・配送先を確認</Link>
    </>
  );
}
