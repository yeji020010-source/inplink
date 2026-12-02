import { endpoint } from "@/modules/api";
import { progress } from "@/modules/campaign-workflow/progress";
export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "brand", async (actor) => {
    return Response.json(
      await progress(
        actor,
        campaignId,
        new URL(req.url).searchParams.get("stage"),
      ),
    );
  });
}
