"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui";

export default function ErrorScreen({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations();
  return (
    <main id="content" className="state" role="alert">
      <h1>{t("errors.failed")}</h1>
      <Button className="primary" onClick={reset}>
        {t("common.retry")}
      </Button>
      <Link className="button" href={`/${locale}`}>
        {t("common.home")}
      </Link>
    </main>
  );
}
