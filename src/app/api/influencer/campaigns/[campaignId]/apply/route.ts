import { endpoint } from "@/modules/api";
import { applyForCampaign } from "@/modules/influencer-pool/applications";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "influencer", async (actor) => {
    const result = await applyForCampaign(actor, campaignId, await req.json());
    return Response.json(result, {
      status: result.idempotentReplay ? 200 : 201,
    });
  });
}
