"use client";

import { ActionIcon, Menu, Tooltip, UnstyledButton } from "@mantine/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconBuilding, IconCalendarStats, IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand,
  IconClock, IconIdBadge2, IconLayoutDashboard, IconLogout, IconMenu2, IconPool,
  IconReceipt, IconSettings, IconTools, IconUser, IconUsers, IconX, IconSpeakerphone,
  IconFileText, IconChartBar, IconKey, IconAdjustments, IconChevronDown,
} from "@tabler/icons-react";
import type { Session } from "next-auth";
import { signOut } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useVisibleTabs } from "@/hooks/use-visible-tabs";
import { useTranslation } from "@/hooks/useTranslation";
import { BreadcrumbContext } from "@/components/visitor/visitor-breadcrumb";
import { menuSummary } from "@/lib/client/menu-summary";
import { api } from "@/lib/client/api";
import { visibleDashboardSources } from "@/lib/menu-dashboards";
import { appDayjs } from "@/lib/date-time";
import { dashboardLinks, menuDashboards, vipVisitor, visibleDashboardNavigation } from "@/lib/menu-dashboards";
import { canReadServices } from "@/lib/service-permissions";
import { canManageAquara } from "@/lib/aquara-permissions";
import { NotificationBell } from "./notification-bell";
import { LanguageFlag } from "./language-flag";
import styles from "./visitor-app-shell.module.css";

const modules = [
  { en: "Dashboard", mm: "ဒက်ရှ်ဘုတ်", href: "/dashboard", icon: IconLayoutDashboard },
  { en: "Property", mm: "အိမ်ခြံမြေ", href: "/dashboard/overview/property", icon: IconBuilding },
  { en: "Resident", mm: "နေထိုင်သူ", href: "/dashboard/overview/residents", icon: IconUsers },
  { en: "Billing & Finance", mm: "ဘဏ္ဍာရေး", href: "/dashboard/overview/billing", icon: IconReceipt },
  { en: "Maintenance", mm: "ပြုပြင်ထိန်းသိမ်းမှု", href: "/dashboard/overview/maintenance", icon: IconTools },
  { en: "Visitor", mm: "ဧည့်သည်", href: "/dashboard/overview/visitors", icon: IconIdBadge2 },
  { en: "Amenities", mm: "အသုံးအဆောင်များ", href: "/dashboard/overview/amenities", icon: IconPool },
  { en: "Employee", mm: "ဝန်ထမ်း", href: "/dashboard/overview/staff", icon: IconCalendarStats },
  { en: "Communication", mm: "ဆက်သွယ်ရေး", href: "/dashboard/overview/communication", icon: IconSpeakerphone },
  { en: "Documents", mm: "စာရွက်စာတမ်း", href: "/dashboard/overview/documents", icon: IconFileText },
  { en: "Reports", mm: "အစီရင်ခံစာ", href: "/dashboard/overview/reports", icon: IconChartBar },
  { en: "Master Settings", mm: "အခြေခံဆက်တင်", href: "/dashboard/overview/master-setting", icon: IconAdjustments },
  { en: "User Management", mm: "အသုံးပြုသူ", href: "/dashboard/overview/user-management", icon: IconKey },
];

const moduleRoots: Record<string, string[]> = {
  property: ["buildings", "floors", "units", "facilities", "3d-view"], residents: ["residents"],
  billing: ["billing", "payments", "finance"], maintenance: ["maintenance"], visitors: ["visitors"],
  amenities: ["amenities"], staff: ["staff"], communication: ["communication", "announcements"],
  documents: ["documents"], reports: ["reports"], "master-setting": ["master-setting"],
  settings: ["settings", "aquara"], "user-management": ["user-management"],
};
const additionalPages: Record<string, { en: string; mm: string; href: string }[]> = {
  property: [{ en: "3D Layout Editor", mm: "3D Layout Editor", href: "/dashboard/3d-view/editor" }],
  billing: [{ en: "EV Charging", mm: "EV အားသွင်းခ", href: "/dashboard/billing/ev-charging" }],
};

const visitorPages = (session: Session | null) => [
  { en: "Overview", mm: "အကျဉ်းချုပ်", href: "/dashboard/overview/visitors" },
  { en: "Visitors", mm: "ဧည့်သည်များ", href: "/dashboard/visitors/registration" },
  ...(canReadServices(session) ? [vipVisitor] : []),
  { en: "Delivery Logs", mm: "ပို့ဆောင်မှုများ", href: "/dashboard/visitors/delivery" },
  { en: "Approvals", mm: "အတည်ပြုချက်များ", href: "/dashboard/visitors/approval" },
  { en: "History", mm: "မှတ်တမ်း", href: "/dashboard/visitors/history" },
];

type SectionTab = { href: string; label: React.ReactNode };

function SectionNavigation({ items, active, title, more }: {
  items: SectionTab[];
  active?: string;
  title: string;
  more: string;
}) {
  const { container, measure, visible } = useVisibleTabs<HTMLElement>(items.length);
  const hidden = items.slice(visible);
  const linkClass = (selected: boolean) => `${styles.subnavLink} ${selected ? styles.subnavActive : ""}`;
  const trigger = <>{more}<IconChevronDown size={14} aria-hidden /></>;
  return (
    <nav ref={container} className={styles.navContainer} aria-label={title}>
      <div ref={measure} className={`${styles.subnav} ${styles.measure}`} aria-hidden="true">
        {items.map(item => <span key={item.href} className={linkClass(item.href === active)}>{item.label}</span>)}
        <span className={linkClass(true)}>{trigger}</span>
      </div>
      <div className={styles.subnav}>
        {items.slice(0, visible).map(({ href, label }) => (
          <Link key={href} href={href} aria-current={href === active ? "page" : undefined} className={linkClass(href === active)}>
            {label}
          </Link>
        ))}
        {hidden.length > 0 && (
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <button type="button" className={linkClass(hidden.some(item => item.href === active))}>{trigger}</button>
            </Menu.Target>
            <Menu.Dropdown mah="70dvh" style={{ overflowY: "auto" }}>
              {hidden.map(({ href, label }) => (
                <Menu.Item component={Link} key={href} href={href} aria-current={href === active ? "page" : undefined}
                  color={href === active ? "#b0163f" : undefined} fw={href === active ? 600 : 400}>
                  {label}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        )}
      </div>
    </nav>
  );
}

export function VisitorAppShell({ children, session, showIntegrations }: { showIntegrations: boolean; children: React.ReactNode; session: Session | null }) {
  const pathname = usePathname();
  const { lang, setLang } = useTranslation();
  const [formContext, setFormContext] = useState<{ path: string; returnTo: string }>();
  const contextPath = formContext?.path === pathname ? formContext.returnTo : pathname;
  useEffect(() => {
    if (pathname.startsWith("/dashboard/resource-form/") || pathname === "/dashboard/maintenance/task-form") {
      let returnTo = new URLSearchParams(window.location.search).get("returnTo");
      if (returnTo?.startsWith("/dashboard/resource-form/")) {
        returnTo = new URL(returnTo, window.location.origin).searchParams.get("returnTo");
      }
      setFormContext({ path: pathname, returnTo: returnTo?.startsWith("/dashboard/") ? returnTo.split("?")[0] : pathname });
    } else setFormContext(undefined);
  }, [pathname]);
  const segments = contextPath.split("/").filter(Boolean);
  const moduleKey = segments[1] === "overview" ? segments[2] : Object.keys(moduleRoots).find((key) => moduleRoots[key].includes(segments[1]));
  const isVisitor = moduleKey === "visitors";
  const config = moduleKey ? menuDashboards[moduleKey] : undefined;
  const activeModule = moduleKey ? `/dashboard/overview/${moduleKey}` : "/dashboard";
  const selectedModule = modules.find((item) => item.href === activeModule);
  const locale = lang === "mm" ? 1 : 0;
  const extraPages = moduleKey ? additionalPages[moduleKey] ?? [] : [];
  const sectionPages = isVisitor ? visitorPages(session) : config ? [
    { en: "Overview", mm: "အကျဉ်းချုပ်", href: `/dashboard/overview/${moduleKey}` },
    ...visibleDashboardNavigation(config, session).filter((item) => item.href !== "/dashboard/aquara" || canManageAquara(session?.user)).map((item) => ({ en: item.label[0], mm: item.label[1], href: item.href })),
    ...dashboardLinks(config, showIntegrations).map((item) => ({ en: item.label[0], mm: item.label[1], href: item.href })),
    ...extraPages,
  ].filter((item, index, all) => all.findIndex((other) => other.href === item.href) === index) : [];
  const activePage = sectionPages.filter((item) => contextPath === item.href || contextPath.startsWith(`${item.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const approvals = useQuery({
    queryKey: ["menu-summary", "/api/resources/visitor-approvals/summary"],
    queryFn: () => menuSummary("/api/resources/visitor-approvals/summary"),
    staleTime: 60_000,
    enabled: isVisitor,
  });
  const pending = approvals.data?.statuses.find((status) => status.name === "Pending")?.value ?? 0;
  const name = session?.user?.name || "Admin";
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  useEffect(() => { setMobileOpen(false); }, [pathname]);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const visibleModules = modules.filter(item => item.en !== "Maintenance" || canReadServices(session));
  const settings = { en: "Settings", mm: "ဆက်တင်", href: "/dashboard/overview/settings", icon: IconSettings };
  const modulePage = moduleKey === "settings" ? settings : contextPath.startsWith("/dashboard/parking")
    ? { en: "Parking", mm: "ယာဉ်ရပ်နားမှု", href: "/dashboard/parking" } : selectedModule;
  const localized = (item: { en: string; mm: string }) => lang === "mm" ? item.mm : item.en;
  // Use the complete navigation, including tabs collapsed into More.
  const page = contextPath === vipVisitor.href ? vipVisitor : sectionPages.find(item => item.href === contextPath);
  const section = sectionPages.find(item => item.href === activePage && item.href !== contextPath);
  const breadcrumb = {
    parent: modulePage && {
      en: modulePage.en,
      label: localized(modulePage),
      href: modulePage.href === contextPath ? undefined : modulePage.href,
    },
    section: section && { label: localized(section), href: section.href },
    current: page ? localized(page) : config?.sources.find(item => item.href === contextPath)?.label[locale],
  };
  const client = useQueryClient();
  // Start data and route loading together, only for the clicked module.
  function loadOverview(href: string) {
    if (href === "/dashboard") {
      void client.prefetchQuery({ queryKey: ["dashboard"], queryFn: () => api("/api/dashboard") });
      return;
    }
    const menu = href.split("/")[3];
    if (menu === "amenities" || !Object.hasOwn(menuDashboards, menu)) return;
    const target = menuDashboards[menu];
    const sources = visibleDashboardSources(target, session);
    const focus = sources.find(source => source.id === target.focus) ?? sources[0];
    for (const { url } of sources) {
      void client.prefetchQuery({
        queryKey: ["menu-summary", url], queryFn: () => menuSummary(url), staleTime: 60_000, retry: false,
      });
    }
    if (focus) void client.prefetchQuery({
      queryKey: ["menu-summary", focus.url, "trend"], queryFn: () => menuSummary(focus.url, true),
      staleTime: 60_000, retry: false,
    });
  }
  function moduleLink({ en, mm, href, icon: Icon }: typeof modules[number], mobile = false) {
    const label = lang === "mm" ? mm : en;
    const active = href === settings.href ? moduleKey === "settings" : href === activeModule;
    const link = (
      <Link key={href} href={href} className={`${styles.moduleLink} ${active ? styles.moduleActive : ""}`}
        aria-current={active ? "page" : undefined} aria-label={label} onClick={event => {
          setMobileOpen(false);
          if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && href !== pathname) loadOverview(href);
        }}>
        <Icon size={20} stroke={1.7} aria-hidden="true" />
        <span className={styles.moduleLabel}>{label}</span>
      </Link>
    );
    if (mobile || expanded) return link;
    return (
      <Tooltip key={href} label={label} position="right" offset={14} withArrow withinPortal
        events={{ hover: true, focus: true, touch: false }}>
        {link}
      </Tooltip>
    );
  }

  const navigation = sectionPages.length ? (
    <SectionNavigation title={config?.title[locale] ?? "Dashboard pages"} active={activePage}
      more={lang === "mm" ? "နောက်ထပ်" : "More"}
      items={sectionPages.map(({ en, mm, href }) => ({
        href,
        label: <>{lang === "mm" ? mm : en}
          {isVisitor && en === "Approvals" && pending > 0 && <span className={styles.count}>{pending > 99 ? "99+" : pending}</span>}
        </>,
      }))}
    />
  ) : null;

  return (
    <div className={styles.shell}>
      <aside className={`${styles.rail} ${expanded ? styles.railExpanded : ""}`} aria-label="Module switcher">
        <Link href="/dashboard" className={styles.brand} aria-label="Ayer Apex Home">
          <span className={styles.brandMark}><Image src="/ayar-apex-emblem.jpg" alt="" width={40} height={27} /></span>
          <span className={styles.moduleLabel}>Ayer Apex</span>
        </Link>
        <nav className={styles.moduleNav} aria-label="Primary modules">{visibleModules.map(item => moduleLink(item))}</nav>
        <div className={styles.railBottom}>{moduleLink(settings)}</div>
      </aside>

      <div className={styles.workspace}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <ActionIcon className={styles.mobileMenu} variant="default" type="button" aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen} aria-controls="visitor-mobile-navigation" onClick={() => setMobileOpen(!mobileOpen)}>
              {mobileOpen ? <IconX size={20} /> : <IconMenu2 size={20} />}
            </ActionIcon>
            <span className={styles.mobileBrand}><Image src="/ayar-apex-emblem.jpg" alt="Ayer Apex" width={32} height={22} /></span>
            <UnstyledButton type="button" className={styles.railToggle} onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded} aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
              title={expanded ? "Collapse sidebar" : "Expand sidebar"}>
              {expanded ? <IconLayoutSidebarLeftCollapse size={20} stroke={1.7} /> : <IconLayoutSidebarLeftExpand size={20} stroke={1.7} />}
            </UnstyledButton>
            <div className={styles.context}><span className={styles.contextName}>{selectedModule ? (lang === "mm" ? selectedModule.mm : selectedModule.en) : moduleKey === "settings" ? (lang === "mm" ? "ဆက်တင်" : "Settings") : "Dashboard"}</span></div>
            <div className={styles.desktopSubnav}>{navigation}</div>
          </div>
          <div className={styles.utilities}>
            {now && <span className={styles.clock}><IconClock size={16} />{appDayjs(now).format("DD MMM · HH:mm")} MMT</span>}
            <Menu shadow="md" width={150} position="bottom-end">
              <Menu.Target><ActionIcon type="button" variant="default" className={styles.language} aria-label={`Language: ${lang === "mm" ? "Myanmar" : "English"}`}><LanguageFlag language={lang} size={18} /></ActionIcon></Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<LanguageFlag language="en" size={20} />} onClick={() => setLang("en")}>English</Menu.Item>
                <Menu.Item leftSection={<LanguageFlag language="mm" size={20} />} onClick={() => setLang("mm")}>Myanmar</Menu.Item>
              </Menu.Dropdown>
            </Menu>
            <div className={styles.bell}><NotificationBell /></div>
            <Menu shadow="md" width={200} position="bottom-end">
              <Menu.Target><UnstyledButton type="button" className={styles.account} aria-label={`Account: ${name}`}><span className={styles.avatar}>{initials}</span></UnstyledButton></Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{name}</Menu.Label>
                <Menu.Item component={Link} href="/dashboard/user-management/users" leftSection={<IconUser size={16} />}>{lang === "mm" ? "ပရိုဖိုင်" : "Profile"}</Menu.Item>
                <Menu.Item leftSection={<IconLogout size={16} />} onClick={() => signOut({ callbackUrl: "/login?signedOut=1" })}>{lang === "mm" ? "ထွက်ရန်" : "Sign out"}</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </div>
        </header>
        {mobileOpen && <nav id="visitor-mobile-navigation" className={styles.mobileDrawer} aria-label="Primary modules">
          {[...visibleModules, settings].map(item => moduleLink(item, true))}
        </nav>}
        <div className={styles.mobileSubnav}>{navigation}</div>
        <BreadcrumbContext.Provider value={breadcrumb}>
        <main className={`${pathname === "/dashboard/overview/visitors" || pathname === "/dashboard/visitors/delivery" || pathname.startsWith("/dashboard/visitors/delivery/") || pathname === "/dashboard/visitors/approval" || pathname.startsWith("/dashboard/visitors/approval/") || pathname === "/dashboard/visitors/registration" || pathname.startsWith("/dashboard/visitors/registration/") ? styles.overviewMain : `${styles.pageMain} mantine-AppShell-main`} ${moduleKey === "residents" ? styles.residentMain : ""}`}>{children}</main>
        </BreadcrumbContext.Provider>
      </div>
    </div>
  );
}
