import { PanelsTopLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Badge, Card } from "./ui";
import type { Role, Screen } from "./routes";

export async function EmptyScreen({
  screen,
  role,
}: {
  screen: Screen;
  role: Role;
}) {
  const t = await getTranslations();
  return (
    <>
      <Badge>{t(`shell.${role}`)}</Badge>
      <h1>{t(`nav.${screen}`)}</h1>
      <Card className="empty">
        <span className="empty-icon">
          <PanelsTopLeft aria-hidden />
        </span>
        <h2>{t("shell.pending")}</h2>
        <p>{t("shell.detail")}</p>
      </Card>
    </>
  );
}
