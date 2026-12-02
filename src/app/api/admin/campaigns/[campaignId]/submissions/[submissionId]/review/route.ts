import { endpoint } from "@/modules/api";
import { review } from "@/modules/campaign-workflow/submissions";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string; submissionId: string }> },
) {
  const { campaignId, submissionId } = await context.params;
  return endpoint(req, "admin", async (actor) => {
    return Response.json(
      await review(actor, campaignId, submissionId, await req.json()),
    );
  });
}
