import { report } from "@/modules/reporting-analytics/report";
import { ReportPanel } from "@/components/report-panel";
import { Fulfillment } from "@/components/fulfillment";
import { CandidateList } from "@/components/candidate-list";
import { notFound } from "next/navigation";
import { guardPage } from "@/modules/auth-access/guards";
import { listBrandCampaigns } from "@/modules/campaign-workflow/brand";
import { campaignLabels } from "@/modules/campaign-workflow/labels";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ campaignId: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { campaignId } = await params;
  const actor = await guardPage("brand", "ko");
  const c = (await listBrandCampaigns(actor)).find(
    (row) => row.id === campaignId,
  );
  if (!c) notFound();
  return (
    <>
      <h1>캠페인 상세</h1>
      <h2>{c.title}</h2>
      <p>
        {campaignLabels[c.status]} · {c.targetCount}명 · {c.desiredStartDate} ~{" "}
        {c.desiredEndDate}
      </p>
      <CandidateList
        actor={actor}
        id={c.id}
        query={new URLSearchParams(await searchParams)}
      />
      <Fulfillment actor={actor} id={c.id} />
      <ReportPanel data={await report(actor, c.id)} />
    </>
  );
}
