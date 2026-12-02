import { guardPage } from "@/modules/auth-access/guards";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  await guardPage("influencer", (await params).locale);
  return <Shell role="influencer">{children}</Shell>;
}
