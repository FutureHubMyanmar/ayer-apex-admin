import { dashboardAccess, dashboardMenu, dashboardPath } from "./dashboard-builder/permissions";
import type { Session } from "next-auth";
import { dashboardLinks, menuDashboards, vipVisitor, visibleDashboardNavigation } from "./menu-dashboards";
import { canReadServices } from "./service-permissions";
import { canManageAquara } from "./aquara-permissions";

export const sidebarModules = [
  { en: "Dashboard", mm: "ဒက်ရှ်ဘုတ်", href: "/dashboard" },
  dashboardMenu,
  { en: "Property", mm: "အိမ်ခြံမြေ", href: "/dashboard/overview/property" },
  { en: "Resident", mm: "နေထိုင်သူ", href: "/dashboard/overview/residents" },
  { en: "Billing & Finance", mm: "ဘဏ္ဍာရေး", href: "/dashboard/overview/billing" },
  { en: "Maintenance", mm: "ပြုပြင်ထိန်းသိမ်းမှု", href: "/dashboard/overview/maintenance" },
  { en: "Visitor", mm: "ဧည့်သည်", href: "/dashboard/overview/visitors" },
  { en: "Amenities", mm: "အသုံးအဆောင်များ", href: "/dashboard/overview/amenities" },
  { en: "Employee", mm: "ဝန်ထမ်း", href: "/dashboard/overview/staff" },
  { en: "Communication", mm: "ဆက်သွယ်ရေး", href: "/dashboard/overview/communication" },
  { en: "Documents", mm: "စာရွက်စာတမ်း", href: "/dashboard/overview/documents" },
  { en: "Reports", mm: "အစီရင်ခံစာ", href: "/dashboard/overview/reports" },
  { en: "Master Settings", mm: "အခြေခံဆက်တင်", href: "/dashboard/overview/master-setting" },
  { en: "User Management", mm: "အသုံးပြုသူ", href: "/dashboard/overview/user-management" },
  { en: "Developer Setting", mm: "Developer ဆက်တင်", href: "/dashboard/overview/developer-setting" },
  { en: "Settings", mm: "ဆက်တင်", href: "/dashboard/overview/settings" },
  { en: "Parking", mm: "ယာဉ်ရပ်နားရန်နေရာ", href: "/dashboard/parking" },
];

const additionalPages: Record<string, { en: string; mm: string; href: string }[]> = {
  parking: [
    { en: "Parking Slots", mm: "ကားပါကင်နေရာများ", href: "/dashboard/parking/slots" },
    { en: "Vehicle Registration", mm: "ယာဉ်မှတ်ပုံတင်", href: "/dashboard/parking/registration" },
    { en: "Guest Parking", mm: "ဧည့်သည်ကားပါကင်", href: "/dashboard/parking/guest" },
    { en: "Parking Fees", mm: "ကားပါကင်ခများ", href: "/dashboard/parking/fees" },
  ],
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

export function sidebarPages(moduleKey: string, session: Session | null, showIntegrations: boolean) {
  const config = menuDashboards[moduleKey];
  if ((moduleKey === "reports" || moduleKey === "developer-setting") && config) return dashboardLinks(config, showIntegrations)
    .map((item) => ({ en: item.label[0], mm: item.label[1], href: item.href }));
  const extraPages = additionalPages[moduleKey] ?? [];
  return moduleKey === "visitors" ? visitorPages(session) : config ? [
    { en: "Overview", mm: "အကျဉ်းချုပ်", href: `/dashboard/overview/${moduleKey}` },
    ...visibleDashboardNavigation(config, session).filter((item) => item.href !== "/dashboard/aquara" || canManageAquara(session?.user)).map((item) => ({ en: item.label[0], mm: item.label[1], href: item.href })),
    ...dashboardLinks(config, showIntegrations).map((item) => ({ en: item.label[0], mm: item.label[1], href: item.href })),
    ...extraPages,
  ].map(item => item.href === "/dashboard/settings" ? { ...item, en:"Appearance",mm:"အသွင်အပြင်" } : item)
    .filter((item, index, all) => all.findIndex((other) => other.href === item.href) === index) : extraPages;
}

export const sectionKey = (href: string) => "section:" + href;
export const sidebarModuleKey = (href: string) => href.substring(href.lastIndexOf("/") + 1);

export function sectionPermission(href: string) {
  if (href === dashboardPath) return "dashboard.view";
  if (href === "/dashboard") return null;
  const section = sidebarModuleKey(href);
  return (section === "master-setting" || section === "developer-setting") ? "settings" : section === "user-management" ? "users" : section;
}

export function sectionAvailable(href: string, session: Session | null) {
  if (href === dashboardPath) return dashboardAccess(session).view;
  const permission = sectionPermission(href);
  return !!session?.user.active && (!permission || session.user.permissions?.includes(permission) === true);
}

export function menuPages(href: string, session: Session | null, integrations: boolean) {
  if (href === "/dashboard" || href === dashboardPath) return [];
  return sidebarPages(sidebarModuleKey(href), session, integrations)
    .filter(item => {
      const role = session?.user.role ?? "";
      if (item.href === "/dashboard/settings/backup") return ["Super Admin", "Admin"].includes(role);
      if (item.href === "/dashboard/master-setting/booking-prices") return ["Super Admin", "Admin", "Manager"].includes(role);
      return item.href !== "/dashboard/billing/reports";
    });
}
