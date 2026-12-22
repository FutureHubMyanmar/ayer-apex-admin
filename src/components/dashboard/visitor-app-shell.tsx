"use client";

import { ActionIcon, Menu, Tooltip, UnstyledButton } from "@mantine/core";
import { useQueryClient } from "@tanstack/react-query";
import {
  IconBuilding, IconCalendarStats, IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand,
  IconClock, IconIdBadge2, IconLayoutDashboard, IconLogout, IconMenu2, IconPool,
  IconReceipt, IconSettings, IconTools, IconUser, IconUsers, IconX, IconSpeakerphone,
  IconFileText, IconChartBar, IconKey, IconAdjustments, IconChevronDown,
} from "@tabler/icons-react";
import type { Session } from "next-auth";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { BreadcrumbContext } from "@/components/visitor/visitor-breadcrumb";
import { loadMenuData } from "@/lib/client/menu-navigation";
import { appDayjs } from "@/lib/date-time";
import { dashboardLinks, menuDashboards, vipVisitor, visibleDashboardNavigation } from "@/lib/menu-dashboards";
import { canReadServices } from "@/lib/service-permissions";
import { canManageAquara } from "@/lib/aquara-permissions";
import { NotificationBell } from "./notification-bell";
import { SubmenuIcon } from "./submenu-icon";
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
  billing: [
    { en: "EV Charging Bills", mm: "EV အားသွင်းဘေလ်များ", href: "/dashboard/billing/ev-charging" },
    { en: "Parking Bills", mm: "ကားပါကင်ဘေလ်များ", href: "/dashboard/billing/parking-bills" },
    { en: "Booking Bills", mm: "ဘွတ်ကင်ဘေလ်များ", href: "/dashboard/billing/booking-bills" },
  ],
};

const visitorPages = (session: Session | null) => [
  { en: "Overview", mm: "အကျဉ်းချုပ်", href: "/dashboard/overview/visitors" },
  { en: "Visitors", mm: "ဧည့်သည်များ", href: "/dashboard/visitors/registration" },
  ...(canReadServices(session) ? [vipVisitor] : []),
  { en: "Delivery Logs", mm: "ပို့ဆောင်မှုများ", href: "/dashboard/visitors/delivery" },
];

export function VisitorAppShell({ children, session, showIntegrations }: { showIntegrations: boolean; children: React.ReactNode; session: Session | null }) {
  const pathname = usePathname();
  const { lang, setLang } = useTranslation();
  const [formContext, setFormContext] = useState<{ path: string; returnTo: string }>();
  // Booking details belong to the booking menu even when Back leads to the calendar.
  const bookingResource = pathname.match(/^\/dashboard\/resource-form\/([^/]+-bookings)\//)?.[1];
  const bookingPath = bookingResource
    ? menuDashboards.amenities.sources.find(source => source.id === bookingResource)?.href
    : undefined;
  const contextPath = bookingPath ?? (formContext?.path === pathname ? formContext.returnTo : pathname);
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
  const config = moduleKey ? menuDashboards[moduleKey] : undefined;
  const standardListTables = Boolean(segments[1]) && segments[1] !== "overview" && !pathname.startsWith("/dashboard/reports/management-centre");
  const activeModule = moduleKey ? `/dashboard/overview/${moduleKey}` : "/dashboard";
  const selectedModule = modules.find((item) => item.href === activeModule);
  const locale = lang === "mm" ? 1 : 0;
  function pagesFor(moduleKey: string) {
    const config = menuDashboards[moduleKey];
    if (moduleKey === "reports" && config) return dashboardLinks(config, showIntegrations)
      .map((item) => ({ en: item.label[0], mm: item.label[1], href: item.href }));
    const extraPages = additionalPages[moduleKey] ?? [];
    return moduleKey === "visitors" ? visitorPages(session) : config ? [
      { en: "Overview", mm: "အကျဉ်းချုပ်", href: `/dashboard/overview/${moduleKey}` },
      ...visibleDashboardNavigation(config, session).filter((item) => item.href !== "/dashboard/aquara" || canManageAquara(session?.user)).map((item) => ({ en: item.label[0], mm: item.label[1], href: item.href })),
      ...dashboardLinks(config, showIntegrations).map((item) => ({ en: item.label[0], mm: item.label[1], href: item.href })),
      ...extraPages,
    ].filter((item, index, all) => all.findIndex((other) => other.href === item.href) === index) : [];
  }
  const sectionPages = moduleKey ? pagesFor(moduleKey) : [];
  const [openModule, setOpenModule] = useState(moduleKey);
  useEffect(() => { setOpenModule(moduleKey); }, [moduleKey, contextPath]);
  const activePage = sectionPages.filter((item) => contextPath === item.href || contextPath.startsWith(`${item.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const name = session?.user?.name || "Admin";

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

  const can = (permission: string) => session?.user.active === true &&
    session.user.permissions?.includes(permission) === true;
  const visibleModules = modules.filter(({ href }) => {
    if (href === "/dashboard") return true;
    const key = href.slice("/dashboard/overview/".length);
    if (key === "master-setting") return can("settings");
    if (key === "user-management") return can("users");
    return can(key);
  });
  const settings = { en: "Settings", mm: "ဆက်တင်", href: "/dashboard/overview/settings", icon: IconSettings };
  const modulePage = moduleKey === "settings" ? settings : contextPath.startsWith("/dashboard/parking")
    ? { en: "Parking", mm: "ယာဉ်ရပ်နားမှု", href: "/dashboard/parking" } : selectedModule;
  const localized = (item: { en: string; mm: string }) => lang === "mm" ? item.mm : item.en;
  const page = contextPath === vipVisitor.href ? vipVisitor : sectionPages.find(item => item.href === contextPath);
  const section = sectionPages.find(item => item.href === activePage && item.href !== contextPath);
  const breadcrumb = {
    home: { label: lang === "mm" ? "ဒက်ရှ်ဘုတ်" : "Dashboard", href: "/dashboard" },
    parent: modulePage && {
      en: modulePage.en,
      label: localized(modulePage),
      href: modulePage.href === contextPath ? undefined : modulePage.href,
    },
    section: section && { label: localized(section), href: section.href },
    current: page ? localized(page) : config?.sources.find(item => item.href === contextPath)?.label[locale],
  };
  const client = useQueryClient();
  function onNavigate(event: React.MouseEvent, href: string) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || href === pathname) return;
    loadMenuData(client, session, href, lang);
  }
  function moduleLink({ en, mm, href, icon: Icon }: typeof modules[number], mobile = false) {
    const label = lang === "mm" ? mm : en;
    const active = href === settings.href ? moduleKey === "settings" : href === activeModule;
    const key = href === "/dashboard" ? undefined : href.slice("/dashboard/overview/".length);
    const pages = key ? pagesFor(key).filter(item => item.href !== "/dashboard/billing/reports") : [];
    const open = (mobile || expanded) && openModule === key;
    const content = <>
      <Icon size={20} stroke={1.7} aria-hidden="true" />
      <span className={styles.moduleLabel}>{label}</span>
    </>;
    const link = pages.length ? (
      <div key={href}>
        <button type="button" aria-label={label} aria-expanded={open} className={styles.moduleLink}
          data-active={active ? (open && activePage ? "parent" : "current") : undefined}
          onClick={() => {
            if (!mobile) setExpanded(true);
            setOpenModule(open ? undefined : key);
          }}>
          {content}
          {(expanded || mobile) && <IconChevronDown size={15} className={styles.chevron} aria-hidden />}
        </button>
        {open && <div className={styles.children}>
          {pages.map(item => (
            <Link key={item.href} href={item.href} className={styles.childLink}
              aria-current={active && activePage === item.href ? "page" : undefined}
              onClick={event => {
                setMobileOpen(false);
                onNavigate(event, item.href);
              }}>
              <SubmenuIcon href={item.href} />
              <span>{localized(item)}</span>
            </Link>
          ))}
        </div>}
      </div>
    ) : (
      <Link key={href} href={href} className={styles.moduleLink}
        aria-current={active ? "page" : undefined} aria-label={label} onClick={event => {
          setMobileOpen(false);
          onNavigate(event, href);
        }}>
        {content}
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

  return (
    <div className={styles.shell} lang={lang === "mm" ? "my" : "en"}>
      <aside className={`${styles.rail} ${expanded ? styles.railExpanded : ""}`} aria-label="Module switcher">
        <Link href="/dashboard" className={styles.brand} aria-label="Ayer Apex Home">
          <span className={styles.brandMark} aria-hidden="true" />
          {expanded && <span className={`${styles.brandWordmark} ayer-wordmark`}>Ayer Apex</span>}
        </Link>
        <nav className={styles.moduleNav} aria-label="Primary modules">
          {visibleModules.map(item => moduleLink(item))}
          {can("settings") && <div className={styles.railBottom}>{moduleLink(settings)}</div>}
        </nav>
      </aside>

      <div className={styles.workspace}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <ActionIcon className={styles.mobileMenu} variant="default" type="button" aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen} aria-controls="visitor-mobile-navigation" onClick={() => setMobileOpen(!mobileOpen)}>
              {mobileOpen ? <IconX size={20} /> : <IconMenu2 size={20} />}
            </ActionIcon>
            <span className={styles.mobileBrand} role="img" aria-label="Ayer Apex" />
            <UnstyledButton type="button" className={styles.railToggle} onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded} aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
              title={expanded ? "Collapse sidebar" : "Expand sidebar"}>
              {expanded ? <IconLayoutSidebarLeftCollapse size={20} stroke={1.7} /> : <IconLayoutSidebarLeftExpand size={20} stroke={1.7} />}
            </UnstyledButton>
            <div className={styles.context}>
              <span className={styles.contextName}>Integrated Smart Property Management</span>
            </div>
          </div>
          <div className={styles.utilities}>
            {now && <span className={styles.clock}><IconClock size={16} />{appDayjs(now).format("DD MMM · HH:mm")} MMT</span>}
            <Menu shadow="md" width={150} position="bottom-end">
              <Menu.Target>
                <UnstyledButton type="button" className={styles.language} aria-label={`Language: ${lang === "mm" ? "Myanmar" : "English"}`}>
                  <LanguageFlag language={lang} />
                  <span>{lang === "mm" ? "Myanmar" : "English"}</span>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<LanguageFlag language="en" size={20} />} onClick={() => setLang("en")}>English</Menu.Item>
                <Menu.Item leftSection={<LanguageFlag language="mm" size={20} />} onClick={() => setLang("mm")}>Myanmar</Menu.Item>
              </Menu.Dropdown>
            </Menu>
            <div className={styles.bell}><NotificationBell /></div>
            <Menu shadow="md" width={200} position="bottom-end">
              <Menu.Target>
                <UnstyledButton type="button" className={styles.account} aria-label={`Account: ${name}`}>
                  <span className={styles.avatar}><IconUser size={19} stroke={1.8} aria-hidden="true" /></span>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{name}</Menu.Label>
                {can("users") && <Menu.Item component={Link} href="/dashboard/user-management/users" leftSection={<IconUser size={16} />}>{lang === "mm" ? "ပရိုဖိုင်" : "Profile"}</Menu.Item>}
                <Menu.Item leftSection={<IconLogout size={16} />} onClick={() => signOut({ callbackUrl: "/login?signedOut=1" })}>{lang === "mm" ? "ထွက်ရန်" : "Sign out"}</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </div>
        </header>
        {mobileOpen && <nav id="visitor-mobile-navigation" className={styles.mobileDrawer} aria-label="Primary modules">
          {visibleModules.map(item => moduleLink(item, true))}
          {can("settings") && moduleLink(settings, true)}
        </nav>}
        <BreadcrumbContext.Provider value={breadcrumb}>
        <main data-dashboard-main="" data-list-tables={standardListTables || undefined} className={`${pathname === "/dashboard/overview/visitors" || pathname === "/dashboard/visitors/delivery" || pathname.startsWith("/dashboard/visitors/delivery/") || pathname === "/dashboard/visitors/approval" || pathname.startsWith("/dashboard/visitors/approval/") || pathname === "/dashboard/visitors/registration" || pathname.startsWith("/dashboard/visitors/registration/") ? styles.overviewMain : `${styles.pageMain} mantine-AppShell-main`} ${moduleKey === "residents" ? styles.residentMain : ""}`}>{children}</main>
        </BreadcrumbContext.Provider>
      </div>
    </div>
  );
}
