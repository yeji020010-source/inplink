import { getTranslations } from "next-intl/server";
export default async function Loading() {
  const t = await getTranslations("common");
  return (
    <div className="card state" role="status" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      <div className="skeleton" />
      <div className="skeleton" />
    </div>
  );
}
