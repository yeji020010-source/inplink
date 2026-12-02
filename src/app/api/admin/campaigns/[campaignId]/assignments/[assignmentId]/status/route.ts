import { endpoint } from "@/modules/api";
import { setStage } from "@/modules/campaign-workflow/progress";
export async function PATCH(
  req: Request,
  context: { params: Promise<{ campaignId: string; assignmentId: string }> },
) {
  const { campaignId, assignmentId } = await context.params;
  return endpoint(req, "admin", async (actor) => {
    return Response.json(
      await setStage(actor, campaignId, assignmentId, await req.json()),
    );
  });
}
