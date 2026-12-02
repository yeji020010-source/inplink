import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

export default async function NotFound() {
  const locale = await getLocale();
  const t = await getTranslations();
  return (
    <main id="content" className="state">
      <h1>{t("errors.missing")}</h1>
      <Link className="button primary" href={`/${locale}`}>
        {t("common.home")}
      </Link>
    </main>
  );
}
