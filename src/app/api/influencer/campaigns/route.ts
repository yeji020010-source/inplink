import { endpoint } from "@/modules/api";
import { offers } from "@/modules/influencer-pool/applications";
export async function GET(req: Request) {
  return endpoint(req, "influencer", async (actor) => {
    return Response.json({ campaigns: await offers(actor) });
  });
}
