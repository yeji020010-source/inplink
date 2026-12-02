import { endpoint } from "@/modules/api";
import { acknowledge } from "@/modules/campaign-workflow/progress";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "admin", async (actor) => {
    return Response.json(
      await acknowledge(actor, campaignId, await req.json()),
    );
  });
}
