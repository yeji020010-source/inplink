import { endpoint } from "@/modules/api";
import { reviewList } from "@/modules/campaign-workflow/submissions";
export async function GET(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId } = await context.params;
  return endpoint(req, "admin", async (actor) => {
    return Response.json({
      submissions: await reviewList(
        actor,
        campaignId,
        new URL(req.url).searchParams.get("reviewStatus"),
      ),
    });
  });
}
