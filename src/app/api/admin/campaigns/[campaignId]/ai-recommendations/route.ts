import { endpoint } from "@/modules/api";
import { generateRecommendations } from "@/modules/ai-matching/recommendations";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "admin", async (actor) => {
    return Response.json(
      await generateRecommendations(actor, campaignId, await req.json()),
    );
  });
}
