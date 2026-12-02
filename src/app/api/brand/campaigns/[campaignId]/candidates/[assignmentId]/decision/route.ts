import { endpoint } from "@/modules/api";
import { decide } from "@/modules/ai-matching/recommendations";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string; assignmentId: string }> },
) {
  const { campaignId, assignmentId } = await context.params;
  return endpoint(req, "brand", async (actor) => {
    return Response.json(
      await decide(actor, campaignId, assignmentId, await req.json()),
    );
  });
}
