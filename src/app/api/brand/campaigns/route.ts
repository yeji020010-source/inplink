import { endpoint } from "@/modules/api";
import {
  createBrandCampaign,
  listBrandCampaigns,
} from "@/modules/campaign-workflow/brand";
export function GET(req: Request) {
  return endpoint(req, "brand", async (actor) =>
    Response.json({ campaigns: await listBrandCampaigns(actor) }),
  );
}
export function POST(req: Request) {
  return endpoint(req, "brand", async (actor) => {
    const input = await req.json();
    if (input?.prDisclosureAgreed !== true)
      return Response.json({ code: "PR_DISCLOSURE_REQUIRED" }, { status: 400 });
    const result = await createBrandCampaign(actor, input);
    return Response.json(
      { campaign: result.campaign },
      { status: result.created ? 201 : 200 },
    );
  });
}
