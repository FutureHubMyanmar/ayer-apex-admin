"use client";

import { ActionIcon, Menu, UnstyledButton } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import {
  IconBuilding, IconCalendarStats, IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand,
  IconClock, IconIdBadge2, IconLayoutDashboard, IconLogout, IconMenu2, IconPool,
  IconReceipt, IconSettings, IconTools, IconUser, IconUsers, IconX,
} from "@tabler/icons-react";
import type { Session } from "next-auth";
import { signOut } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import type { DashboardSummary } from "@/lib/dashboard-summary";
import { appDayjs } from "@/lib/date-time";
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
];

const visitorPages = [
  { en: "Overview", mm: "အကျဉ်းချုပ်", href: "/dashboard/overview/visitors" },
  { en: "Registration", mm: "မှတ်ပုံတင်ခြင်း", href: "/dashboard/visitors/registration" },
  { en: "Delivery Logs", mm: "ပို့ဆောင်မှုများ", href: "/dashboard/visitors/delivery" },
  { en: "Approvals", mm: "အတည်ပြုချက်များ", href: "/dashboard/visitors/approval" },
  { en: "History", mm: "မှတ်တမ်း", href: "/dashboard/visitors/history" },
];

export function VisitorAppShell({ children, session }: { children: React.ReactNode; session: Session | null }) {
  const pathname = usePathname();
  const { lang, setLang } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const approvals = useQuery({
    queryKey: ["menu-summary", "/api/resources/visitor-approvals/summary"],
    queryFn: () => api<DashboardSummary>("/api/resources/visitor-approvals/summary"),
    staleTime: 60_000,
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

  const moduleLinks = modules.map(({ en, mm, href, icon: Icon }) => (
    <Link key={href} href={href} className={`${styles.moduleLink} ${en === "Visitor" ? styles.moduleActive : ""}`}
      aria-current={en === "Visitor" ? "page" : undefined} aria-label={lang === "mm" ? mm : en} title={lang === "mm" ? mm : en}
      onClick={() => setMobileOpen(false)}>
      <Icon size={20} stroke={1.7} aria-hidden="true" />
      <span className={styles.moduleLabel}>{lang === "mm" ? mm : en}</span>
    </Link>
  ));

  const navigation = (
    <nav className={styles.subnav} aria-label={lang === "mm" ? "ဧည့်သည်ကဏ္ဍ စာမျက်နှာများ" : "Visitor module pages"}>
      {visitorPages.map(({ en, mm, href }) => {
        const active = href === "/dashboard/overview/visitors" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`${styles.subnavLink} ${active ? styles.subnavActive : ""}`}>
          {lang === "mm" ? mm : en}
          {en === "Approvals" && pending > 0 && <span className={styles.count}>{pending > 99 ? "99+" : pending}</span>}
        </Link>;
      })}
    </nav>
  );

  return (
    <div className={styles.shell}>
      <aside className={`${styles.rail} ${expanded ? styles.railExpanded : ""}`} aria-label="Module switcher">
        <div>
          <Link href="/dashboard" className={styles.brand} aria-label="Sky Haven CMS Home">
            <span className={styles.brandMark}><Image src="/sky-haven-blue-gradient.png" alt="" width={40} height={27} /></span>
            <span className={styles.moduleLabel}>Sky Haven</span>
          </Link>
          <nav className={styles.moduleNav} aria-label="Primary modules">{moduleLinks}</nav>
        </div>
        <div className={styles.railBottom}>
          <Link href="/dashboard/overview/settings" className={styles.moduleLink} aria-label="System settings" title="Settings">
            <IconSettings size={20} stroke={1.7} /><span className={styles.moduleLabel}>Settings</span>
          </Link>
        </div>
      </aside>

      <div className={styles.workspace}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <ActionIcon className={styles.mobileMenu} variant="default" type="button" aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen} aria-controls="visitor-mobile-navigation" onClick={() => setMobileOpen(!mobileOpen)}>
              {mobileOpen ? <IconX size={20} /> : <IconMenu2 size={20} />}
            </ActionIcon>
            <span className={styles.mobileBrand}><Image src="/sky-haven-blue-gradient.png" alt="" width={28} height={19} /></span>
            <UnstyledButton type="button" className={styles.railToggle} onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded} aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
              title={expanded ? "Collapse sidebar" : "Expand sidebar"}>
              {expanded ? <IconLayoutSidebarLeftCollapse size={20} stroke={1.7} /> : <IconLayoutSidebarLeftExpand size={20} stroke={1.7} />}
            </UnstyledButton>
            <div className={styles.context}><span className={styles.contextName}>{lang === "mm" ? "ဧည့်သည်" : "Visitor"}</span></div>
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
                <Menu.Item leftSection={<IconLogout size={16} />} onClick={() => signOut({ callbackUrl: "/login" })}>{lang === "mm" ? "ထွက်ရန်" : "Sign out"}</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </div>
        </header>
        {mobileOpen && <nav id="visitor-mobile-navigation" className={styles.mobileDrawer} aria-label="Primary modules">{moduleLinks}<Link href="/dashboard/overview/settings" className={styles.moduleLink}><IconSettings size={20} />{lang === "mm" ? "ဆက်တင်" : "Settings"}</Link></nav>}
        <div className={styles.mobileSubnav}>{navigation}</div>
        <main className={pathname === "/dashboard/overview/visitors" || pathname === "/dashboard/visitors/delivery" || pathname.startsWith("/dashboard/visitors/delivery/") || pathname === "/dashboard/visitors/approval" || pathname.startsWith("/dashboard/visitors/approval/") || pathname === "/dashboard/visitors/registration" || pathname.startsWith("/dashboard/visitors/registration/") ? styles.overviewMain : `${styles.pageMain} mantine-AppShell-main`}>{children}</main>
      </div>
    </div>
  );
}
