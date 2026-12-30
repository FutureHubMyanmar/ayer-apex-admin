import type { Session } from "next-auth";
import { canManageServices, canReadServices } from "@/lib/service-permissions";

export type DashboardLabel = readonly [string, string];
export type DashboardSource = {
  id: string;
  label: DashboardLabel;
  href: string;
  url: string;
  permission?: string;
  managersOnly?: boolean;
  hideFromNavigation?: boolean;
};
export type MenuDashboard = {
  title: DashboardLabel;
  description: DashboardLabel;
  sources: DashboardSource[];
  links?: { label: DashboardLabel; href: string }[];
  focus?: string;
};

export const integrationsLink = {
  label: ["Integrations", "ချိတ်ဆက်မှုများ"],
  href: "/dashboard/settings/integrations",
} as const;

export function dashboardLinks(config: MenuDashboard, showIntegrations: boolean) {
  const links = config.links ?? [];
  return config === menuDashboards.settings && showIntegrations ? [...links, integrationsLink] : links;
}

const resource = (
  id: string, en: string, mm: string, href: string,
  options: Pick<DashboardSource, "permission" | "managersOnly" | "hideFromNavigation"> = {},
): DashboardSource => ({ id, label: [en, mm], href, url: `/api/resources/${id}/summary`, ...options });

const buildings = resource("buildings", "Buildings", "အဆောက်အဦးများ", "/dashboard/buildings");
const units = resource("units", "Units / Rooms", "ယူနစ်များ / အခန်းများ", "/dashboard/units");
const residents = resource("residents", "Residents", "နေထိုင်သူများ", "/dashboard/residents/directory");
const invoices = resource("invoices", "Invoices", "ငွေတောင်းခံလွှာများ", "/dashboard/billing/invoice");
const payments = resource("payments", "Payment records", "ငွေပေးချေမှုမှတ်တမ်းများ", "/dashboard/billing/payments");
const requests = resource("maintenance-requests", "Service requests", "ဝန်ဆောင်မှုတောင်းဆိုချက်များ", "/dashboard/maintenance", { permission: "maintenance" });
const visitors = resource("visitors", "Visitors", "ဧည့်သည်များ", "/dashboard/visitors/registration");
const documents = resource("documents", "Documents", "စာရွက်စာတမ်းများ", "/dashboard/documents/list");
const roles = resource("roles", "Roles", "အသုံးပြုသူအဆင့်များ", "/dashboard/user-management/roles");
const aquara: DashboardSource = {
  id: "aquara", label: ["Aqara hubs", "Aqara ဟပ်များ"],
  href: "/dashboard/aquara", url: "/api/aquara/summary",
};

/** Dashboard links are additive; existing list/detail URLs remain unchanged. */
export const menuDashboards: Record<string, MenuDashboard> = {
  property: {
    title: ["Property Dashboard", "အိမ်ခြံမြေ ဒက်ရှ်ဘုတ်"],
    description: ["Buildings, room occupancy and common-area records in one place.", "အဆောက်အဦး၊ အခန်းအခြေအနေနှင့် ဘုံနေရာများ၏ အကျဉ်းချုပ်။"],
    focus: "units",
    sources: [
      buildings, resource("floors", "Floors", "အလွှာများ", "/dashboard/floors"), units,
      resource("facilities", "Facilities", "ဘုံအသုံးအဆောင်များ", "/dashboard/facilities"),
    ],
    links: [
      { label: ["3D property view", "3D အိမ်ခြံမြေမြင်ကွင်း"], href: "/dashboard/3d-view" },
      { label: ["360° tours", "360° ဓာတ်ပုံများ"], href: "/dashboard/3d-view/tours" },
    ],
  },
  residents: {
    title: ["Resident Dashboard", "နေထိုင်သူ ဒက်ရှ်ဘုတ်"],
    description: ["Resident accounts, family members and move requests.", "နေထိုင်သူ၊ မိသားစုဝင်နှင့် အဝင်အထွက်တောင်းဆိုချက်များ။"],
    sources: [
      residents, resource("family-members", "Family members", "မိသားစုဝင်များ", "/dashboard/residents/family"),
      resource("move-requests", "Move-in / move-out requests", "အဝင် / အထွက်တောင်းဆိုချက်များ", "/dashboard/residents/move-in-out"),
    ],
  },
  billing: {
    links: [{ label: ["Booking Bills", "ဘွတ်ကင်ဘေလ်များ"], href: "/dashboard/billing/booking-bills" }],
    title: ["Billing & Finance Dashboard", "ငွေတောင်းခံလွှာနှင့် ဘဏ္ဍာရေး ဒက်ရှ်ဘုတ်"],
    description: ["Track invoice and payment statuses, fees and expense records.", "ငွေတောင်းခံလွှာ၊ ငွေပေးချေမှု၊ အခကြေးငွေနှင့် အသုံးစရိတ်မှတ်တမ်းများ။"],
    sources: [
      invoices, payments,
      resource("maintenance-fees", "Maintenance fees", "လစဉ်ထိန်းသိမ်းခများ", "/dashboard/billing/maintenance"),
      resource("utility-bills", "Utility bills", "ယူတီလီတီဘေလ်များ", "/dashboard/billing/utilities"),
      resource("internet-bills", "Internet bills", "အင်တာနက်ဘေလ်များ", "/dashboard/billing/internet"),
      resource("entertainment-bills", "Entertainment bills", "ဖျော်ဖြေရေးဘေလ်များ", "/dashboard/billing/entertainment"),
      resource("late-fees", "Late fees", "နောက်ကျကြေးများ", "/dashboard/billing/late-fees"),
      resource("refunds", "Refunds", "ငွေပြန်အမ်းမှုများ", "/dashboard/billing/refunds"),
      resource("expenses", "Expenses", "အသုံးစရိတ်များ", "/dashboard/billing/expenses"),
      resource("financial-reports", "Financial reports", "ဘဏ္ဍာရေးအစီရင်ခံစာများ", "/dashboard/billing/reports"),
    ],
  },
  maintenance: {
    title: ["Maintenance Dashboard", "ပြုပြင်ထိန်းသိမ်းမှု ဒက်ရှ်ဘုတ်"],
    description: ["Monitor requests, assigned work and preventive maintenance within your access scope.", "မိမိကြည့်ခွင့်ရှိသော တောင်းဆိုချက်၊ တာဝန်ပေးထားသောလုပ်ငန်းနှင့် ကြိုတင်ထိန်းသိမ်းမှုများ။"],
    sources: [
      requests,
      resource("work-orders", "Assigned tasks", "တာဝန်ပေးထားသောလုပ်ငန်းများ", "/dashboard/maintenance/orders", { permission: "maintenance" }),
      resource("preventive-tasks", "Preventive schedules", "ကြိုတင်ထိန်းသိမ်းမှု အချိန်ဇယားများ", "/dashboard/maintenance/preventive", { permission: "maintenance", managersOnly: true }),
      resource("complaints", "Complaints", "တိုင်ကြားချက်များ", "/dashboard/maintenance/complaints", { permission: "maintenance", managersOnly: true, hideFromNavigation: true }),
    ],
  },
  visitors: {
    title: ["Visitor Dashboard", "ဧည့်သည် ဒက်ရှ်ဘုတ်"],
    description: ["Visitor presence, approvals, passes and deliveries.", "ဧည့်သည်ဝင်ထွက်မှု၊ အတည်ပြုချက်၊ ဝင်ခွင့်ကတ်နှင့် ပို့ဆောင်မှုများ။"],
    sources: [
      visitors, resource("visitor-approvals", "Security approvals", "လုံခြုံရေးအတည်ပြုချက်များ", "/dashboard/visitors/approval"),
      resource("deliveries", "Deliveries", "ပို့ဆောင်မှုများ", "/dashboard/visitors/delivery"),
      resource("visitor-passes", "Visitor passes", "ဧည့်သည်ဝင်ခွင့်ကတ်များ", "/dashboard/visitors"),
    ],
    links: [{ label: ["Visitor history", "ဧည့်သည်မှတ်တမ်း"], href: "/dashboard/visitors/history" }],
  },
  amenities: {
    title: ["Amenities Booking Dashboard", "အသုံးအဆောင်ဘွတ်ကင် ဒက်ရှ်ဘုတ်"],
    description: ["Compare gym, pool, meeting-room, BBQ and event bookings.", "ဂျင်မ်၊ ရေကူးကန်၊ အစည်းအဝေးခန်း၊ BBQ နှင့် ပွဲခန်းမဘွတ်ကင်များ။"],
    sources: [
      resource("gym-bookings", "Gym bookings", "ဂျင်မ်ဘွတ်ကင်များ", "/dashboard/amenities/gym"),
      resource("pool-bookings", "Pool bookings", "ရေကူးကန်ဘွတ်ကင်များ", "/dashboard/amenities/pool"),
      resource("meeting-bookings", "Meeting-room bookings", "အစည်းအဝေးခန်းဘွတ်ကင်များ", "/dashboard/amenities/meeting"),
      resource("bbq-bookings", "BBQ bookings", "BBQ ဘွတ်ကင်များ", "/dashboard/amenities/bbq"),
      resource("event-bookings", "Event bookings", "ပွဲခန်းမဘွတ်ကင်များ", "/dashboard/amenities/event"),
    ],
  },
  communication: {
    title: ["Communication Dashboard", "ဆက်သွယ်ရေး ဒက်ရှ်ဘုတ်"],
    description: ["Announcements, notices, broadcast records and resident feedback.", "ကြေညာချက်၊ အသိပေးချက်၊ စုပေါင်းပေးပို့မှုနှင့် နေထိုင်သူတုံ့ပြန်ချက်များ။"],
    sources: [
      resource("announcements", "Announcements", "ကြေညာချက်များ", "/dashboard/announcements"),
      resource("notices", "Notices", "အသိပေးချက်များ", "/dashboard/communication/notices"),
      resource("broadcasts", "Broadcast records", "စုပေါင်းပေးပို့မှုမှတ်တမ်းများ", "/dashboard/communication/broadcast"),
      resource("feedback", "Feedback", "တုံ့ပြန်ချက်များ", "/dashboard/communication/feedback"),
    ],
  },
  staff: {
    title: ["Employee Management", "ဝန်ထမ်းစီမံခန့်ခွဲမှု"],
    description: ["Employee profiles, attendance records and shift schedules.", "ဝန်ထမ်းစာရင်း၊ တက်ရောက်မှုမှတ်တမ်းနှင့် အလှည့်ကျတာဝန်များ။"],
    sources: [
      resource("staff", "Employees", "ဝန်ထမ်းစာရင်း", "/dashboard/staff/list", { permission: "staff" }),
      resource("attendance", "Attendance records", "တက်ရောက်မှုမှတ်တမ်းများ", "/dashboard/staff/attendance"),
      resource("shifts", "Shift schedules", "အလှည့်ကျတာဝန်များ", "/dashboard/staff/shift"),
    ],
  },
  documents: {
    title: ["Document Dashboard", "စာရွက်စာတမ်း ဒက်ရှ်ဘုတ်"],
    description: ["Document records, status and document-type coverage.", "စာရွက်စာတမ်းမှတ်တမ်း၊ အခြေအနေနှင့် အမျိုးအစားများ။"],
    sources: [documents, resource("document-types", "Document types", "စာရွက်စာတမ်းအမျိုးအစားများ", "/dashboard/master-setting/document-type")],
  },
  reports: {
    links: [
      { label: ["Executive Overview", "စီမံခန့်ခွဲမှု အနှစ်ချုပ်"], href: "/dashboard/reports/management-centre" },
      { label: ["Financial Reports", "ဘဏ္ဍာရေး အစီရင်ခံစာများ"], href: "/dashboard/reports/management-centre/financial" },
      { label: ["Operational Reports", "လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာများ"], href: "/dashboard/reports/management-centre/operational" },
    ],
    title: ["Reports Dashboard", "အစီရင်ခံစာ ဒက်ရှ်ဘုတ်"],
    description: ["Cross-module record summaries and shortcuts to detailed reports.", "လုပ်ငန်းကဏ္ဍအလိုက် မှတ်တမ်းအကျဉ်းချုပ်နှင့် အသေးစိတ်အစီရင်ခံစာများ။"],
    sources: [
      { ...payments, href: "/dashboard/reports/payment" },
      { ...units, href: "/dashboard/reports/occupancy" },
      { ...requests, href: "/dashboard/reports/maintenance" },
      { ...visitors, href: "/dashboard/reports/visitor" },
    ],
  },
  "developer-setting": {
    title: ["Developer Setting", "Developer ဆက်တင်"],
    description: ["Project API endpoints.", "Project ၏ API လမ်းကြောင်းများ။"],
    sources: [],
    links: [{ label: ["API Endpoints", "API လမ်းကြောင်းများ"], href: "/dashboard/developer-setting/api-endpoints" }],
  },
  "master-setting": {
    links: [
      { label: ["Electricity meter", "လျှပ်စစ်မီတာ"], href: "/dashboard/master-setting/electricity-meter" },
      { label: ["Booking Prices", "ဘွတ်ကင်ဈေးနှုန်းများ"], href: "/dashboard/master-setting/booking-prices" },
      { label: ["Custom Columns", "စိတ်ကြိုက်ကော်လံများ"], href: "/dashboard/master-setting/custom-columns" },
    ],
    title: ["Master Setting Dashboard", "အခြေခံဆက်တင် ဒက်ရှ်ဘုတ်"],
    description: ["Reference-data coverage across property, staff, billing and services.", "အိမ်ခြံမြေ၊ ဝန်ထမ်း၊ ဘဏ္ဍာရေးနှင့် ဝန်ဆောင်မှု အခြေခံစာရင်းများ။"],
    sources: [
      resource("unit-types", "Unit types", "ယူနစ်အမျိုးအစားများ", "/dashboard/master-setting/unit-types", { permission: "property" }),
      resource("payment-methods", "Payment methods", "ငွေပေးချေမှုနည်းလမ်းများ", "/dashboard/master-setting/payment-method"),
      resource("payment-types", "Payment types", "ငွေပေးချေမှုအမျိုးအစားများ", "/dashboard/master-setting/payment-type"),
      resource("document-types", "Document types", "စာရွက်စာတမ်းအမျိုးအစားများ", "/dashboard/master-setting/document-type"),
      resource("resident-types", "Resident types", "နေထိုင်သူအမျိုးအစားများ", "/dashboard/master-setting/resident-type"),
      resource("utility-bill-types", "Utility bill types", "ယူတီလီတီဘေလ်အမျိုးအစားများ", "/dashboard/master-setting/utility-bills-type"),
      resource("request-types", "Request types", "တောင်းဆိုမှုအမျိုးအစားများ", "/dashboard/master-setting/request-type"),
    ],
  },
  settings: {
    title: ["Settings Dashboard", "ဆက်တင် ဒက်ရှ်ဘုတ်"],
    description: ["Saved configuration sections and registered Aqara hubs.", "သိမ်းထားသောဆက်တင်နှင့် စာရင်းသွင်းထားသော ထိန်းချုပ်ကိရိယာများ။ Device သို့ command မပို့ပါ။"],
    sources: [
      { id: "saved-settings", label: ["Saved setting sections", "သိမ်းထားသောဆက်တင်ကဏ္ဍများ"], href: "/dashboard/settings", url: "/api/settings/summary" },
      aquara,
    ],
    links: [
      { label: ["Appearance & colours", "အသွင်အပြင်နှင့်အရောင်"], href: "/dashboard/settings" },
      { label: ["Company profile", "ကုမ္ပဏီအချက်အလက်"], href: "/dashboard/settings/company-profile" },
      { label: ["Condo information", "ကွန်ဒိုအချက်အလက်"], href: "/dashboard/settings/condo-info" },
      { label: ["Currency / tax", "ငွေကြေး / အခွန်"], href: "/dashboard/settings/currency-tax" },
      { label: ["Notification settings", "အသိပေးချက်ဆက်တင်"], href: "/dashboard/settings/notification-settings" },
      { label: ["Backup", "အရန်သိမ်းဆည်းခြင်း"], href: "/dashboard/settings/backup" },
    ],
  },
  "user-management": {
    title: ["User Management Dashboard", "အသုံးပြုသူစီမံခန့်ခွဲမှု ဒက်ရှ်ဘုတ်"],
    description: ["User account status, permission roles and recorded access events.", "အသုံးပြုသူအခြေအနေ၊ ခွင့်ပြုချက်အဆင့်နှင့် ဝင်ရောက်အသုံးပြုမှုမှတ်တမ်းများ။"],
    sources: [
      resource("users", "Users", "အသုံးပြုသူများ", "/dashboard/user-management/users"), roles,
      resource("access-logs", "Access events", "ဝင်ရောက်အသုံးပြုမှုမှတ်တမ်းများ", "/dashboard/user-management/access-logs"),
    ],
  },
};

export function visibleDashboardSources(config: MenuDashboard, session: Session | null): DashboardSource[] {
  if (!session?.user.active) return [];
  return config.sources.filter(source =>
    (!source.permission || session.user.permissions?.includes(source.permission)) &&
    (!source.managersOnly || canManageServices(session)));
}

export const vipVisitor = { href: "/dashboard/visitors/vip-visitor", en: "VIP Visitor", mm: "VIP ဧည့်သည်" };

/** Navigation-only links do not create duplicate dashboard summary cards. */
export function visibleDashboardNavigation(config: MenuDashboard, session: Session | null): { href: string; label: DashboardLabel }[] {
  return visibleDashboardSources(config, session).flatMap((source) => {
    if (source.hideFromNavigation) return [];
    const link = { href: source.href, label: source.label };
    return config === menuDashboards.visitors && source === visitors && canReadServices(session)
      ? [link, { href: vipVisitor.href, label: [vipVisitor.en, vipVisitor.mm] as const }]
      : [link];
  });
}
