import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/auth-form";
import { invitationValid } from "@/modules/auth-access/service";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { token, locale } = await params;
  if (await invitationValid(token)) return <AuthForm invitation={token} />;
  const t = await getTranslations("auth");
  return (
    <section className="card auth-panel">
      <h1>{t("invite")}</h1>
      <p role="alert">{t("invalid")}</p>
      <Link className="button primary" href={`/${locale}/login`}>
        {t("login")}
      </Link>
    </section>
  );
}
