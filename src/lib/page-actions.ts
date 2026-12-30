import { menuDashboards } from "./menu-dashboards";

export const pageActions = ["create", "edit", "delete", "approve", "reject", "export"] as const;
export type PageAction = typeof pageActions[number];
export const actionKey = (resource: string, action: PageAction) => "action:" + resource + ":" + action;

export const decisionPages = new Set(["payments", "expenses", "maintenance-requests", "visitor-approvals", "move-requests",
  "gym-bookings", "pool-bookings", "meeting-bookings", "event-bookings", "bbq-bookings"]);

export function decisionAction(resource: string, input: Record<string, unknown>, prior?: unknown): PageAction | undefined {
  if (!decisionPages.has(resource)) return;
  if (input.approve === true) return "approve";
  if (typeof input.status !== "string" || input.status === prior) return;
  if (resource === "payments" && input.status === "Completed") return "approve";
  if (resource === "payments" && input.status === "Failed") return "reject";
  if (["Approved", "Confirmed"].includes(input.status)) return "approve";
  if (["Declined", "Rejected", "Unavailable"].includes(input.status) ||
      (resource.endsWith("-bookings") && input.status === "Cancelled")) return "reject";
}

const paths: Record<string, string> = {};
for (const menu of Object.values(menuDashboards)) {
  for (const source of menu.sources) paths[source.href] = source.id;
}
Object.assign(paths, {
  "/dashboard/visitors": "visitors", "/dashboard/visitors/registration": "visitor-passes",
  "/dashboard/visitors/history": "visitors", "/dashboard/visitors/vip-visitor": "maintenance-requests",
  "/dashboard/3d-view/tours": "panoramas",
  "/dashboard/3d-view/editor": "building-layout", "/dashboard/3d-view/editor/unit-models": "unit-models",
  "/dashboard/3d-view": "units", "/dashboard/amenities": "amenities", "/dashboard/payments": "payments",
  "/dashboard/billing": "invoices", "/dashboard/parking": "parking-slots", "/dashboard/parking/slots": "parking-slots",
  "/dashboard/parking/registration": "vehicles", "/dashboard/parking/fees": "parking-fees", "/dashboard/parking/guest": "guest-parking",
  "/dashboard/staff": "users", "/dashboard/maintenance/task-form": "work-orders", "/dashboard/maintenance/technician": "technicians",
  "/dashboard/documents": "documents", "/dashboard/maintenance/vip-requests": "maintenance-requests",
  "/dashboard/billing/ev-charging": "ev-charging", "/dashboard/billing/booking-bills": "booking-bills",
  "/dashboard/billing/parking-bills": "parking-bills", "/dashboard/master-setting/staff-type": "staff-types",
  "/dashboard/master-setting/custom-columns": "custom-columns",
  "/dashboard/master-setting/booking-prices": "booking-prices", "/dashboard/master-setting/electricity-meter": "electricity-meter",
  "/dashboard/settings": "settings", "/dashboard/settings/backup": "backup", "/dashboard/aquara": "aquara",
  "/dashboard/reports/maintenance": "service-reports", "/dashboard/reports/payment": "payment-report",
  "/dashboard/reports/visitor": "visitor-report", "/dashboard/reports/occupancy": "occupancy-report",
  "/dashboard/reports/management-centre": "executive-overview", "/dashboard/reports/management-centre/operational": "operational-overview",
  "/dashboard/reports/management-centre/financial": "financial-overview",
});
for (const key of ["company-profile","condo-info","currency-tax","notification-settings"]) paths["/dashboard/settings/"+key] = key;
for (const section of ["property","residents","billing","maintenance","amenities","visitors"]) paths["/dashboard/overview/" + section] = section + "-overview";
export function pageResource(pathname: string): string | undefined {
  const form = pathname.match(/^\/dashboard\/resource-form\/([^/]+)/);
  if (form) return form[1] === "unittypes" ? "unit-types" : form[1];
  let path = pathname;
  while (path.startsWith("/dashboard/")) {
    if (Object.hasOwn(paths, path)) return paths[path];
    path = path.slice(0, path.lastIndexOf("/"));
  }
}
