import { endpoint } from "@/modules/api";
import { applicants } from "@/modules/influencer-pool/applications";
export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "admin", async (actor) => {
    return Response.json({ applications: await applicants(actor, campaignId) });
  });
}
