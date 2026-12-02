import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ShellNavigation } from "./shell-navigation";
import type { Role } from "./routes";

export async function Shell({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  const t = await getTranslations("common");
  return (
    <div className={`shell ${role}`} data-shell={role}>
      <a className="skip button" href="#content">
        {t("skip")}
      </a>
      <ShellNavigation role={role} />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
