import { after } from "next/server";
import { generateRecommendations } from "@/modules/ai-matching/recommendations";
import { endpoint } from "@/modules/api";
import { assignCandidates } from "@/modules/influencer-pool/admin";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId: id } = await context.params;
  return endpoint(req, "admin", async (actor) => {
    const result = await assignCandidates(actor, id, await req.json());
    if (result.assignedCount)
      after(() => generateRecommendations(actor, id).then(() => undefined));
    return Response.json(result);
  });
}
