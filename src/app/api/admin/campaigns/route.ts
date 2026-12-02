import { endpoint } from "@/modules/api";
import { adminCampaigns } from "@/modules/influencer-pool/admin";
export async function GET(req: Request) {
  return endpoint(req, "admin", async (actor) =>
    Response.json(await adminCampaigns(actor, new URL(req.url).searchParams), {
      status: 200,
    }),
  );
}
