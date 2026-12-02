import { endpoint } from "@/modules/api";
import { writeNote } from "@/modules/campaign-workflow/progress";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string; assignmentId: string }> },
) {
  const { campaignId, assignmentId } = await context.params;
  return endpoint(req, "brand", async (actor) => {
    const result = await writeNote(
      actor,
      campaignId,
      assignmentId,
      await req.json(),
    );
    return Response.json(result, {
      status: result.idempotentReplay ? 200 : 201,
    });
  });
}
