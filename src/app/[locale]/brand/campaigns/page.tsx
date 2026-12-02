import Link from "next/link";
import { guardPage } from "@/modules/auth-access/guards";
import { listBrandCampaigns } from "@/modules/campaign-workflow/brand";
import { campaignLabels } from "@/modules/campaign-workflow/labels";
import { Badge, Card } from "@/components/ui";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const rows = await listBrandCampaigns(await guardPage("brand", "ko"));
  return (
    <>
      <h1>캠페인 목록</h1>
      <Link className="button primary" href="/ko/brand/campaigns/new">
        새 캠페인 의뢰
      </Link>
      {(await searchParams).submitted === "1" && (
        <p role="status">
          캠페인 의뢰가 접수되었습니다. 입금 확인 후 인플루언서 섭외가
          시작됩니다.
        </p>
      )}
      <div className="records">
        {rows.map((c) => (
          <Card key={c.id}>
            <Badge>{campaignLabels[c.status]}</Badge>
            <h2>
              <Link href={`/ko/brand/campaigns/${c.id}`}>{c.title}</Link>
            </h2>
            <p>
              {c.campaignType === "product_shipping"
                ? "제품 배송형"
                : "매장 방문형"}{" "}
              · {c.targetCount}명 · {c.channel}
            </p>
            <p>
              {c.desiredStartDate} ~ {c.desiredEndDate}
            </p>
            <p>
              등록일{" "}
              {new Intl.DateTimeFormat("ko-KR", {
                timeZone: "Asia/Seoul",
              }).format(new Date(c.createdAt))}
            </p>
            {c.status === "pending_payment" && (
              <p>무통장 입금 및 세금계산서는 담당 운영자에게 문의해 주세요.</p>
            )}
          </Card>
        ))}
      </div>
      {!rows.length && <p>아직 의뢰한 시딩 캠페인이 없습니다.</p>}
    </>
  );
}
