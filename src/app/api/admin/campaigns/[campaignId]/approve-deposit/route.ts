import { endpoint } from "@/modules/api";
import { approveDeposit } from "@/modules/influencer-pool/admin";
export async function POST(
  req: Request,
  context: { params: Promise<{ campaignId: string }> },
) {
  const { campaignId: id } = await context.params;
  return endpoint(req, "admin", async (actor) =>
    Response.json(await approveDeposit(actor, id, await req.json()), {
      status: 200,
    }),
  );
}
