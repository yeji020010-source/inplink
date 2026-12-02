import { endpoint } from "@/modules/api";
import { adminCampaign } from "@/modules/influencer-pool/admin";
export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId: id } = await context.params;
  return endpoint(req, "admin", async (actor) =>
    Response.json(await adminCampaign(actor, id), { status: 200 }),
  );
}
