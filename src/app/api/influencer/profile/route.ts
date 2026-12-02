import { endpoint } from "@/modules/api";
import { ownProfile } from "@/modules/influencer-pool/applications";
export async function GET(req: Request) {
  return endpoint(req, "influencer", async (actor) => {
    return Response.json(await ownProfile(actor));
  });
}
