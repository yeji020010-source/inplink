import { endpoint } from "@/modules/api";
import { receipt } from "@/modules/campaign-workflow/submissions";
export async function POST(
  req: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const { assignmentId } = await context.params;
  return endpoint(req, "influencer", async (actor) => {
    return Response.json(await receipt(actor, assignmentId, await req.json()));
  });
}
