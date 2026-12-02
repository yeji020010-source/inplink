import "server-only";
import { captureFailure } from "./operations/telemetry";
import { z } from "zod";
import { requireRole } from "./auth-access/guards";
import { AccessError, type SessionUser } from "./auth-access/service";

export async function endpoint(
  request: Request,
  role: SessionUser["role"],
  run: (actor: SessionUser) => Promise<Response>,
  shipping = false,
) {
  try {
    const actor = await requireRole(role, shipping);
    if (
      request.method !== "GET" &&
      request.headers.get("origin") !==
        new URL(process.env.NEXT_PUBLIC_APP_URL || request.url).origin
    )
      throw new AccessError(403);
    const response = await run(actor);
    response.headers.set("cache-control", "no-store");
    return response;
  } catch (error) {
    if (!(error instanceof AccessError || error instanceof z.ZodError || error instanceof SyntaxError)) await captureFailure("request");
    if (error instanceof z.ZodError)
      return Response.json(
        {
          code: "INVALID_INPUT",
          fields: error.issues.map((i) => i.path.join(".")),
        },
        { status: 400 },
      );
    return Response.json(
      { code: error instanceof AccessError ? error.code : "REQUEST_FAILED" },
      {
        status:
          error instanceof AccessError
            ? error.status
            : error instanceof SyntaxError
              ? 400
              : 503,
      },
    );
  }
}
