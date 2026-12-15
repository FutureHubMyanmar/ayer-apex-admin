"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Session } from "next-auth";
import { menuDashboards, visibleDashboardNavigation } from "@/lib/menu-dashboards";
import { useTranslation } from "@/hooks/useTranslation";
import styles from "./module-navigation.module.css";

const roots: Record<string, string[]> = {
  property: ["buildings", "floors", "units", "facilities", "3d-view"],
  residents: ["residents"], billing: ["billing", "payments", "finance"],
  maintenance: ["maintenance"], amenities: ["amenities"], staff: ["staff"],
  communication: ["communication", "announcements"], documents: ["documents"],
  reports: ["reports"], "master-setting": ["master-setting"],
  settings: ["settings", "aquara"], "user-management": ["user-management"],
};

export function ModuleNavigation({ session }: { session: Session | null }) {
  const pathname = usePathname();
  const { lang } = useTranslation();
  const segments = pathname.split("/").filter(Boolean);
  const key = segments[1] === "overview" ? segments[2] : Object.keys(roots).find((name) => roots[name].includes(segments[1]));
  const config = key ? menuDashboards[key] : undefined;
  if (!key || !config) return null;
  const locale = lang === "mm" ? 1 : 0;
  const items = [
    { href: `/dashboard/overview/${key}`, label: locale ? "အကျဉ်းချုပ်" : "Overview" },
    ...visibleDashboardNavigation(config, session).map((item) => ({ href: item.href, label: item.label[locale] })),
    ...(config.links ?? []).map((item) => ({ href: item.href, label: item.label[locale] })),
  ].filter((item, index, all) => all.findIndex((other) => other.href === item.href) === index);
  const active = items.filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return <nav className={styles.wrap} aria-label={config.title[locale]}>
    <span className={styles.title}>{config.title[locale]}</span>
    <div className={styles.scroll}><div className={styles.links}>
      {items.map((item) => <Link key={item.href} href={item.href} className={`${styles.link} ${active === item.href ? styles.active : ""}`} aria-current={active === item.href ? "page" : undefined}>{item.label}</Link>)}
    </div></div>
  </nav>;
}
