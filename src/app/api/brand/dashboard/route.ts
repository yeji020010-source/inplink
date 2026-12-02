import { endpoint } from "@/modules/api";
import { dashboard } from "@/modules/reporting-analytics/report";
export async function GET(req: Request) {
  return endpoint(req, "brand", async (actor) => {
    const {
      campaigns,
      selectedCampaignId,
      summary,
      todayPosts,
      unpostedAssignments,
    } = await dashboard(actor, new URL(req.url).searchParams.get("campaignId"));
    return Response.json({
      campaigns,
      selectedCampaignId,
      summary,
      todayPosts,
      unpostedAssignments,
    });
  });
}
