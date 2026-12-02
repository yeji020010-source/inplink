import { endpoint } from "@/modules/api";
import { shipping } from "@/modules/campaign-workflow/progress";
export async function GET(req: Request) {
  return endpoint(
    req,
    "admin",
    async (actor) => {
      return Response.json(
        await shipping(actor, new URL(req.url).searchParams),
      );
    },
    true,
  );
}
