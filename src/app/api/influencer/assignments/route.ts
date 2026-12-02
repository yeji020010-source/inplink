import { endpoint } from "@/modules/api";
import { assignments } from "@/modules/campaign-workflow/submissions";
export async function GET(req: Request) {
  return endpoint(req, "influencer", async (actor) => {
    return Response.json({
      assignments: await assignments(
        actor,
        undefined,
        new URL(req.url).searchParams.get("status"),
      ),
    });
  });
}
