import { handleAuth } from "@/modules/auth-access/http";
export function POST(request: Request) {
  return handleAuth(request, "request-verification");
}
