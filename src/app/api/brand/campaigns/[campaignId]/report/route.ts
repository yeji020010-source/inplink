import { endpoint } from "@/modules/api";
import { report } from "@/modules/reporting-analytics/report";
export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "brand", async (actor) => {
    return Response.json({ report: await report(actor, campaignId) });
  });
}
