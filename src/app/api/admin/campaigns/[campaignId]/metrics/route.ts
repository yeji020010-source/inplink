import { endpoint } from "@/modules/api";
import { metrics } from "@/modules/campaign-workflow/submissions";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "admin", async (actor) => {
    return Response.json(await metrics(actor, campaignId, await req.json()));
  });
}
