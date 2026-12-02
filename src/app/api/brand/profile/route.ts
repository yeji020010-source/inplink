import { endpoint } from "@/modules/api";
import {
  getBrandProfile,
  upsertBrandProfile,
} from "@/modules/campaign-workflow/brand";
export function GET(req: Request) {
  return endpoint(req, "brand", async (actor) =>
    Response.json({ profile: await getBrandProfile(actor) }),
  );
}
export function PUT(req: Request) {
  return endpoint(req, "brand", async (actor) =>
    Response.json({
      profile: await upsertBrandProfile(actor, await req.json()),
    }),
  );
}
