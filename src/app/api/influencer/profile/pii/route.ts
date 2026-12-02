import { endpoint } from "@/modules/api";
import { writeAddress } from "@/modules/influencer-pool/applications";
export async function PUT(req: Request) {
  return endpoint(req, "influencer", async (actor) => {
    return Response.json(await writeAddress(actor, await req.json()));
  });
}
