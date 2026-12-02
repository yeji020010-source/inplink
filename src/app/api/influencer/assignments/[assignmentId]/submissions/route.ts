import { endpoint } from "@/modules/api";
import { submitPost } from "@/modules/campaign-workflow/submissions";
export async function POST(
  req: Request,
  context: { params: Promise<{ assignmentId: string }> },
) {
  const { assignmentId } = await context.params;
  return endpoint(req, "influencer", async (actor) => {
    const result = await submitPost(actor, assignmentId, await req.json());
    return Response.json(result, {
      status: result.idempotentReplay ? 200 : 201,
    });
  });
}
