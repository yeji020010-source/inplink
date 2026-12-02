import { endpoint } from "@/modules/api";
import { offers } from "@/modules/influencer-pool/applications";
export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "influencer", async (actor) => {
    return Response.json({ campaign: (await offers(actor, campaignId))[0] });
  });
}
