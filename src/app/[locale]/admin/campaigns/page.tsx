import Link from "next/link";
import { guardPage } from "@/modules/auth-access/guards";
import { adminCampaigns } from "@/modules/influencer-pool/admin";
import { campaignLabels } from "@/modules/campaign-workflow/labels";
import { Card, Badge } from "@/components/ui";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; status?: string }>;
}) {
  const q = await searchParams,
    rows = await adminCampaigns(
      await guardPage("admin", "ko"),
      new URLSearchParams(q),
    );
  return (
    <>
      <h1>캠페인 관리</h1>
      <form className="record-form">
        <label>
          캠페인 검색
          <input name="search" defaultValue={q.search} />
        </label>
        <label>
          진행 상태
          <select name="status" defaultValue={q.status}>
            <option value="">전체</option>
            {Object.entries(campaignLabels).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <button className="button">검색</button>
      </form>
      <div className="records">
        {rows.map((c) => (
          <Card key={c.id}>
            <Badge>{campaignLabels[c.status]}</Badge>
            <h2>
              <Link href={`/ko/admin/campaigns/${c.id}`}>{c.title}</Link>
            </h2>
            {c.hasUnreadBrandUpdate && <strong>브랜드 업데이트</strong>}
          </Card>
        ))}
      </div>
      {!rows.length && <p>조건에 맞는 캠페인이 없습니다.</p>}
    </>
  );
}
