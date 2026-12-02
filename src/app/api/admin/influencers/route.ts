import { endpoint } from "@/modules/api";
import { listPeople, savePerson } from "@/modules/influencer-pool/admin";
export async function GET(req: Request) {
  return endpoint(req, "admin", async (actor) =>
    Response.json(await listPeople(actor, new URL(req.url).searchParams), {
      status: 200,
    }),
  );
}
export async function POST(req: Request) {
  return endpoint(req, "admin", async (actor) =>
    Response.json(await savePerson(actor, await req.json()), { status: 201 }),
  );
}
