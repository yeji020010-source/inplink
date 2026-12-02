import { endpoint } from "@/modules/api";
import { getPerson, savePerson } from "@/modules/influencer-pool/admin";
export async function GET(
  req: Request,
  context: { params: Promise<{ influencerId: string }> },
) {
  const { influencerId: id } = await context.params;
  return endpoint(req, "admin", async (actor) =>
    Response.json(await getPerson(actor, id), { status: 200 }),
  );
}
export async function PATCH(
  req: Request,
  context: { params: Promise<{ influencerId: string }> },
) {
  const { influencerId: id } = await context.params;
  return endpoint(req, "admin", async (actor) =>
    Response.json(await savePerson(actor, await req.json(), id), {
      status: 200,
    }),
  );
}
