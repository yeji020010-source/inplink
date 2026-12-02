import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  AccessError,
  readSession,
  roleHome,
  type SessionUser,
} from "./service";
export const sessionName = "pickly_session";
export async function getSessionUser() {
  return readSession((await cookies()).get(sessionName)?.value);
}
export async function requireRole(role: SessionUser["role"], shipping = false) {
  const user = await getSessionUser();
  if (!user) throw new AccessError(401);
  if (user.role !== role || (shipping && !user.hasShippingAccess))
    throw new AccessError(403);
  return user;
}
export async function guardPage(
  role: SessionUser["role"],
  locale: string,
  shipping = false,
) {
  const user = await getSessionUser();
  if (!user) redirect(`/${locale}/login`);
  if (
    user.role !== role ||
    (shipping && !user.hasShippingAccess) ||
    (role === "influencer" ? "ja" : "ko") !== locale
  )
    redirect(roleHome[user.role]);
  return user;
}
