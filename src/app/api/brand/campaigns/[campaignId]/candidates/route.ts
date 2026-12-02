import { endpoint } from "@/modules/api";
import { candidates } from "@/modules/ai-matching/recommendations";
export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "brand", async (actor) => {
    return Response.json(
      await candidates(actor, campaignId, new URL(req.url).searchParams),
    );
  });
}
