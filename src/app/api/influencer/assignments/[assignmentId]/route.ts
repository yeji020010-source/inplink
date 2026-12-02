import { endpoint } from "@/modules/api";
import { assignments } from "@/modules/campaign-workflow/submissions";
export async function GET(
  req: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const { assignmentId } = await context.params;
  return endpoint(req, "influencer", async (actor) => {
    return Response.json({
      assignment: (await assignments(actor, assignmentId))[0],
    });
  });
}
