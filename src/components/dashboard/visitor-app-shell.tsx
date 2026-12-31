"use client";
import "./ayer-overview.css";
import { dashboardPath } from "@/lib/dashboard-builder/permissions";
import { moduleBranches, type ModuleLink } from "@/lib/module-hierarchy";
import { ModuleMenuBranch } from "./module-menu-branch";
import { BrandImage, BrandName, useCompanyLogo } from "@/components/branding";

import { ActionIcon, Drawer, Menu, Tooltip, UnstyledButton } from "@mantine/core";
import { api } from "@/lib/client/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconBuilding, IconCalendarStats, IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand,
  IconClock, IconIdBadge2, IconLayoutGrid, IconLogout, IconCalendarCheck,
  IconCreditCard, IconSettings, IconTool, IconUser, IconUsers, IconSpeakerphone,
  IconCar, IconChartPie, IconFileText, IconCode, IconChartBar, IconKey, IconAdjustments, IconChevronDown,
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
import { menuDashboards, vipVisitor } from "@/lib/menu-dashboards";
import { menuPages, sectionAvailable, sectionKey, sidebarModuleKey, sidebarModules, sidebarPages } from "@/lib/sidebar-menu";
import { NotificationBell } from "./notification-bell";
import { PageActionScope } from "./page-action-scope";
import { LanguageFlag } from "./language-flag";
import styles from "./visitor-app-shell.module.css";

const icons: Record<string, typeof IconSettings> = {
  "/dashboard": IconLayoutGrid,
  "/dashboard/parking": IconCar,
  [dashboardPath]: IconChartPie,
  "/dashboard/overview/property": IconBuilding,
  "/dashboard/overview/residents": IconUsers,
  "/dashboard/overview/billing": IconCreditCard,
  "/dashboard/overview/maintenance": IconTool,
  "/dashboard/overview/visitors": IconIdBadge2,
  "/dashboard/overview/amenities": IconCalendarCheck,
  "/dashboard/overview/staff": IconCalendarStats,
  "/dashboard/overview/communication": IconSpeakerphone,
  "/dashboard/overview/documents": IconFileText,
  "/dashboard/overview/reports": IconChartBar,
  "/dashboard/overview/master-setting": IconAdjustments,
  "/dashboard/overview/developer-setting": IconCode,
  "/dashboard/overview/user-management": IconKey,
  "/dashboard/overview/settings": IconSettings,
};
const modules = sidebarModules.map(item => ({ ...item, icon: icons[item.href] }));

const workspacePaths = new Set([
  "/dashboard", dashboardPath, "/dashboard/overview/property", "/dashboard/overview/residents",
  "/dashboard/overview/billing", "/dashboard/overview/maintenance", "/dashboard/overview/visitors",
  "/dashboard/overview/amenities", "/dashboard/parking",
]);

const moduleRoots: Record<string, string[]> = {
  parking: ["parking"], property: ["buildings", "floors", "units", "facilities", "3d-view"], residents: ["residents"],
  billing: ["billing", "payments", "finance"], maintenance: ["maintenance"], visitors: ["visitors"],
  amenities: ["amenities"], staff: ["staff"], communication: ["communication", "announcements"],
  documents: ["documents"], reports: ["reports"], "master-setting": ["master-setting"],
  "developer-setting": ["developer-setting"],
  settings: ["settings", "aquara"], "user-management": ["user-management"],
};
export function VisitorAppShell({ children, session, showIntegrations, dashboardsEnabled }: { dashboardsEnabled: boolean; showIntegrations: boolean; children: React.ReactNode; session: Session | null }) {
  const hasCompanyLogo = useCompanyLogo();
  const pathname = usePathname();
  const configured = useQuery({
    queryKey: ["configured-modules", session?.user.id],
    queryFn: () => api<{ links: ModuleLink[]; hiddenPaths: string[]; propertyName?: string }>("/api/modules?navigation=1"),
    enabled: !!session?.user.active,
  });
  const branches = moduleBranches(configured.data?.links ?? []);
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
  const management = contextPath === dashboardPath || contextPath.startsWith(dashboardPath + "/");
  const moduleKey = management ? undefined : segments[1] === "overview" ? segments[2] : Object.keys(moduleRoots).find((key) => moduleRoots[key].includes(segments[1]));
  const config = moduleKey ? menuDashboards[moduleKey] : undefined;
  const managementPages = moduleKey === "developer-setting" || moduleKey === "user-management";
  const overviewTheme = managementPages ? "management" : pathname.startsWith("/dashboard/overview/") || undefined;
  const standardListTables = Boolean(segments[1]) && segments[1] !== "overview" && !pathname.startsWith("/dashboard/reports/management-centre");
  const activeModule = management ? dashboardPath
    : moduleKey === "parking" ? "/dashboard/parking" : moduleKey ? `/dashboard/overview/${moduleKey}` : "/dashboard";
  const selectedModule = modules.find((item) => item.href === activeModule);
  const locale = lang === "mm" ? 1 : 0;
  const hidden = new Set([...(session?.user.hiddenSidebar ?? []), ...(configured.data?.hiddenPaths ?? [])]);
  const pagesFor = (key: string) => sidebarPages(key, session, showIntegrations);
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
    const desktop = window.matchMedia("(min-width: 981px)");
    const close = () => setMobileOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [mobileOpen]);

  const settings = modules.find(item => item.href === "/dashboard/overview/settings")!;
  const isVisible = (href: string) => sectionAvailable(href, session) && !hidden.has(sectionKey(href)) &&
    (href === "/dashboard" || (href === dashboardPath && dashboardsEnabled) || menuPages(href, session, showIntegrations).some(item => !hidden.has(item.href)));
  const visibleModules = modules.filter(({ href }) => href !== settings.href && isVisible(href));
  const modulePage = selectedModule;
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
  function customLinks(mobile = false) {
    return branches.map(node => <ModuleMenuBranch key={node.id} node={node} pathname={pathname}
      collapsed={!expanded && !mobile} onExpand={()=>setExpanded(true)}
      overview={lang === "mm" ? "ခြုံငုံသုံးသပ်ချက်" : "Overview"} />);
  }
  function moduleLink({ en, mm, href, icon: Icon }: typeof modules[number], mobile = false) {
    const label = lang === "mm" ? mm : en;
    const active = href === settings.href ? moduleKey === "settings" : href === activeModule && segments[1] !== "modules";
    const key = href === "/dashboard" ? undefined : sidebarModuleKey(href);
    const pages = menuPages(href, session, showIntegrations).filter(item => !hidden.has(item.href));
    const open = (mobile || expanded) && openModule === key;
    const content = <>
      <Icon size={18} stroke={1.7} aria-hidden="true" />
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

  function navigation(mobile = false) {
    const wide = mobile || expanded;
    const workspace = visibleModules.filter(item => workspacePaths.has(item.href));
    const administration = visibleModules.filter(item => !workspacePaths.has(item.href));
    return <>
      <Link href="/dashboard" className={styles.brand} aria-label="Ayer Apex Home" onClick={() => setMobileOpen(false)}>
        {hasCompanyLogo ? (
          <BrandImage alt="" width={wide ? 160 : 38} height={44} style={{ objectFit: "contain" }} />
        ) : <>
          <svg width="42" height="34" viewBox="0 0 48 34" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="2.35" aria-hidden>
            <path d="M2 31 19 3l17 28h10L29 3 12 31Z" />
          </svg>
          {wide && <span><BrandName /></span>}
        </>}
      </Link>
      <nav className={styles.moduleNav} aria-label="Primary modules">
        {wide && workspace.length > 0 && <div className={styles.groupLabel}>{lang === "mm" ? "လုပ်ငန်းများ" : "Workspace"}</div>}
        {workspace.map(item => moduleLink(item, mobile))}
        {wide && (administration.length > 0 || branches.length > 0) && <div className={styles.groupLabel}>{lang === "mm" ? "စီမံခန့်ခွဲမှု" : "Administration"}</div>}
        {administration.map(item => moduleLink(item, mobile))}
        {customLinks(mobile)}
      </nav>
      {isVisible(settings.href) && <div className={styles.railBottom}>{moduleLink(settings, mobile)}</div>}
    </>;
  }

  return (
    <div className={styles.shell} data-ayer-overview={overviewTheme} lang={lang === "mm" ? "my" : "en"}>
      <aside className={`${styles.rail} ${expanded ? styles.railExpanded : ""}`} aria-label="Module switcher">
        {navigation()}
      </aside>

      <div className={styles.workspace}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <ActionIcon className={styles.mobileMenu} variant="default" type="button" aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen} aria-controls="visitor-mobile-navigation" onClick={() => setMobileOpen(!mobileOpen)}>
              <IconLayoutSidebarLeftExpand size={18} stroke={1.7} />
            </ActionIcon>
            <UnstyledButton type="button" className={styles.railToggle} onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded} aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
              title={expanded ? "Collapse sidebar" : "Expand sidebar"}>
              {expanded ? <IconLayoutSidebarLeftCollapse size={18} stroke={1.7} /> : <IconLayoutSidebarLeftExpand size={18} stroke={1.7} />}
            </UnstyledButton>
            <div className={styles.context}>
              <span className={styles.contextName}>Integrated Smart Property Management</span>
              <span className={styles.property}>{configured.data?.propertyName || "Sky Haven"}</span>
            </div>
          </div>
          <div className={styles.utilities}>
            {now && <span className={styles.clock}><IconClock size={16} />{appDayjs(now).format("DD MMM · HH:mm")} MMT</span>}
            <Menu shadow="md" width={150} position="bottom-end">
              <Menu.Target>
                <UnstyledButton type="button" className={styles.language} aria-label={`Language: ${lang === "mm" ? "Myanmar" : "English"}`}>
                  {lang === "mm" ? "MM" : "EN"}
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
                {session?.user.active && session.user.permissions?.includes("users") && <Menu.Item component={Link} href="/dashboard/user-management/users" leftSection={<IconUser size={16} />}>{lang === "mm" ? "ပရိုဖိုင်" : "Profile"}</Menu.Item>}
                <Menu.Item leftSection={<IconLogout size={16} />} onClick={() => signOut({ callbackUrl: "/login?signedOut=1" })}>{lang === "mm" ? "ထွက်ရန်" : "Sign out"}</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </div>
        </header>
        <Drawer opened={mobileOpen} onClose={() => setMobileOpen(false)} size="min(80vw, 240px)"
          withCloseButton={false} padding={0} position="left" overlayProps={{ opacity: 0.32 }}
          classNames={{ body: styles.mobileDrawer }} aria-label="Module switcher">
          <div id="visitor-mobile-navigation" className={styles.railExpanded} lang={lang === "mm" ? "my" : "en"}>
            {navigation(true)}
          </div>
        </Drawer>
        <BreadcrumbContext.Provider value={breadcrumb}>
        <PageActionScope denied={session?.user.hiddenSidebar ?? []}>
        <main data-dashboard-main="" data-list-tables={standardListTables || undefined} className={`${pathname === "/dashboard" ? styles.executiveMain : pathname === "/dashboard/overview/visitors" || pathname === "/dashboard/visitors/delivery" || pathname.startsWith("/dashboard/visitors/delivery/") || pathname === "/dashboard/visitors/approval" || pathname.startsWith("/dashboard/visitors/approval/") || pathname === "/dashboard/visitors/registration" || pathname.startsWith("/dashboard/visitors/registration/") ? styles.overviewMain : `${styles.pageMain} mantine-AppShell-main`} ${moduleKey === "residents" ? styles.residentMain : ""}`}>{children}</main>
        </PageActionScope>
        </BreadcrumbContext.Provider>
      </div>
    </div>
  );
}
