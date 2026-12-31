import type { Session } from "next-auth";

export const executivePath = "/dashboard/reports/management-centre";
export const dashboardPath = executivePath + "/dashboards";
export const dashboardHref = (id: string) => id === "system-executive" ? executivePath : dashboardPath + "/" + id;
export const dashboardMenu = { href: dashboardPath, en: "Management Center", mm: "စီမံခန့်ခွဲမှု စင်တာ" };

export const dashboardPermissions = {
  "dashboard.view": [dashboardMenu.en, dashboardMenu.mm],
  "dashboard.system.view": ["View System Dashboards", "စနစ်ဒက်ရှ်ဘုတ်များ ကြည့်ရန်"],
  "dashboard.my.view": ["View My Dashboards", "ကိုယ်ပိုင်ဒက်ရှ်ဘုတ်များ ကြည့်ရန်"],
  "dashboard.create": ["Create, copy and edit my dashboards", "ကိုယ်ပိုင်ဒက်ရှ်ဘုတ် ဖန်တီး၊ ကူးယူ၊ ပြင်ရန်"],
  "dashboard.editAny": ["Edit other users’ dashboards", "အခြားသူ၏ ဒက်ရှ်ဘုတ် ပြင်ရန်"],
  "dashboard.archive": ["Archive and restore", "သိမ်းဆည်း၊ ပြန်လည်ရယူရန်"],
  "dashboard.export": ["Export Excel and CSV", "Excel နှင့် CSV ထုတ်ယူရန်"],
  "dashboard.share": ["Share", "မျှဝေရန်"],
  "dashboard.publish": ["Publish", "ထုတ်ပြန်ရန်"],
  "dashboard.sources": ["Data sources", "ဒေတာရင်းမြစ်များ"],
  "dashboard.schedule": ["Schedules", "အချိန်ဇယားများ"],
  "dashboard.alerts": ["Alerts", "အသိပေးချက်များ"],
  "dashboard.templates": ["Templates", "ပုံစံများ"],
  "dashboard.audit": ["Audit", "စစ်ဆေးရန်"],
} as const;

export function dashboardAccess(session?: Session | null) {
  const has = (key: string) => session?.user.permissions?.includes(key) === true;
  const enabled = !!session?.user.active && has("reports") && has("dashboard.view");
  const system = enabled && has("dashboard.system.view");
  const personal = enabled && has("dashboard.my.view");
  const create = personal && has("dashboard.create");
  const editAny = personal && has("dashboard.editAny");
  const share = personal && has("dashboard.share");
  return {
    view: system || personal, personal, system, create, editAny, share,
    archive: (create || editAny) && has("dashboard.archive"),
    export: (system || personal) && has("dashboard.export"),
  };
}

export type DashboardAccess = ReturnType<typeof dashboardAccess>;
