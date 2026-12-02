import { handleAuth } from "@/modules/auth-access/http";
export function GET(request: Request) {
  return handleAuth(request, "session");
}
