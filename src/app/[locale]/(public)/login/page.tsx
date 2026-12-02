import { AuthForm } from "@/components/auth-form";
import { getSessionUser } from "@/modules/auth-access/guards";
import { roleHome } from "@/modules/auth-access/service";
import { redirect } from "next/navigation";
export default async function Page() {
  const user = await getSessionUser();
  if (user) redirect(roleHome[user.role]);
  return <AuthForm />;
}
