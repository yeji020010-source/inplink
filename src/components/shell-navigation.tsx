"use client";

import {
  BriefcaseBusiness,
  CalendarDays,
  ClipboardList,
  ContactRound,
  FolderOpen,
  Globe2,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Truck,
  UserRound,
  LogOut,
  UsersRound,
  X,
} from "lucide-react";
import { Dialog } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { screens, type Role, type Screen } from "./routes";
import { Button } from "./ui";

const menus = {
  public: [],
  brand: [
    ["dashboard", LayoutDashboard],
    ["brandCampaigns", FolderOpen],
    ["newCampaign", Plus],
    ["brandProfile", BriefcaseBusiness],
  ],
  admin: [
    ["adminCampaigns", ClipboardList],
    ["people", UsersRound],
    ["shipping", Truck],
  ],
  influencer: [
    ["offers", CalendarDays],
    ["assignments", Package],
    ["profile", ContactRound],
  ],
} as const;

export function ShellNavigation({ role }: { role: Role }) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const path = pathname.slice(locale.length + 1) || "/";
  const exact = Object.entries(screens).find(([, value]) => value === path);
  const dynamic = Object.entries(screens).find(
    ([, value]) =>
      value.includes("[") &&
      path.slice(0, path.lastIndexOf("/") + 1) ===
        value.slice(0, value.lastIndexOf("/") + 1),
  );
  const screen = (exact ?? dynamic)?.[0] as Screen | undefined;
  const active =
    menus[role].find(([key]) => key === screen) ??
    menus[role].find(([key]) => path.startsWith(screens[key] + "/"));
  const logo = (
    <Link
      className="logo"
      href={`/${locale}`}
      aria-label={`PICKLY · ${t("common.home")}`}
    >
      PICKLY<span aria-hidden>.</span>
    </Link>
  );
  function nav(drawer = false) {
    return (
      <nav aria-label={t("common.menu")}>
        {menus[role].map(([key, Icon]) => {
          const link = (
            <Link
              key={key}
              prefetch={key === "shipping" ? false : undefined}
              href={`/${locale}${screens[key]}`}
              aria-current={
                active?.[0] === key
                  ? key === screen
                    ? "page"
                    : "location"
                  : undefined
              }
            >
              <Icon aria-hidden size={18} />
              <span>{t(`nav.${key}`)}</span>
            </Link>
          );
          return drawer ? (
            <Dialog.Close key={key} asChild>
              {link}
            </Dialog.Close>
          ) : (
            link
          );
        })}
      </nav>
    );
  }
  if (role === "public") {
    const alternate = locale === "ko" ? "ja" : "ko";
    return (
      <header>
        {logo}
        <div className="actions">
          <Link
            className="button"
            href={`/${alternate}${path === "/" ? "" : path}`}
            hrefLang={alternate}
            lang={alternate}
          >
            <Globe2 aria-hidden size={16} />
            {alternate === "ja" ? "日本語" : "한국어"}
          </Link>
          <Link className="button primary" href={`/${locale}/login`}>
            {t("nav.login")}
          </Link>
        </div>
      </header>
    );
  }
  const sidebar = role !== "influencer";
  return (
    <>
      {sidebar && (
        <aside>
          {logo}
          {nav()}
        </aside>
      )}
      <header>
        {sidebar ? (
          <Dialog.Root>
            <Dialog.Trigger asChild>
              <Button className="mobile-toggle" aria-label={t("common.open")}>
                <Menu aria-hidden />
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="veil" />
              <Dialog.Content className="sheet" aria-describedby={undefined}>
                <div className="sheet-head">
                  <Dialog.Title>{t(`shell.${role}`)}</Dialog.Title>
                  <Dialog.Close asChild>
                    <Button aria-label={t("common.close")}>
                      <X aria-hidden />
                    </Button>
                  </Dialog.Close>
                </div>
                {nav(true)}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        ) : (
          logo
        )}
        {sidebar ? (
          <strong className="current">{screen && t(`nav.${screen}`)}</strong>
        ) : (
          <div className="top-nav">{nav()}</div>
        )}
        <span className="identity">
          <UserRound aria-hidden size={16} />
          {t(`shell.${role}`)} · {locale.toUpperCase()}
        </span>
        <Button
          aria-label={t("auth.logout")}
          title={t("auth.logout")}
          onClick={async () => {
            const response = await fetch("/api/auth/logout", {
              method: "POST",
            });
            if (response.ok) window.location.replace(`/${locale}/login`);
          }}
        >
          <LogOut size={16} aria-hidden />
        </Button>
      </header>
      {!sidebar && <div className="bottom-nav">{nav()}</div>}
    </>
  );
}
