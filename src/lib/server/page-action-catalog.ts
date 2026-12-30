import { canCreateInvoice } from "../invoice-permissions";
import { resources } from "./resources";
import { forms } from "../client/fields";
import { actionKey, decisionPages, type PageAction } from "../page-actions";
import type { SidebarGrants } from "../sidebar-grants";
import { ADMIN_ROLES, MANAGER_ROLES } from "./session";

type ActionPage = { label: string; actions: PageAction[]; permission?: string; roles?: string[] };
const supplemental: Record<string, ActionPage> = {
  "ev-charging": { label: "EV charging", actions: ["create", "edit", "export"], permission: "billing" },
  "booking-bills": { label: "Booking bills", actions: ["edit", "delete", "export"], permission: "billing" },
  "parking-bills": { label: "Parking bills", actions: ["export"], permission: "billing" },
  "custom-columns": { label: "Custom columns", actions: ["create", "edit", "delete", "export"], permission: "settings", roles: MANAGER_ROLES },
  "booking-prices": { label: "Booking prices", actions: ["edit"], permission: "settings", roles: MANAGER_ROLES },
  "electricity-meter": { label: "Electricity meter", actions: ["edit"], permission: "settings", roles: MANAGER_ROLES },
  "unit-models": { label: "Unit models", actions: ["create", "edit", "export"], permission: "property" },
  "building-layout": { label: "Building layout", actions: ["edit"], permission: "property" },
  aquara: { label: "Aqara hubs", actions: ["create", "edit", "delete"], permission: "settings", roles: ADMIN_ROLES },
  backup: { label: "Backup", actions: ["export", "edit"], permission: "settings", roles: ADMIN_ROLES },
};
for (const key of ["executive-overview","operational-overview","financial-overview","service-reports","payment-report","visitor-report","occupancy-report"]) {
  supplemental[key] = { label: key.replace(/-/g, " "), actions: ["export"], permission: "reports" };
}
for (const key of ["settings","company-profile","condo-info","currency-tax","notification-settings"]) {
  supplemental[key] = { label: key.replace(/-/g, " "), actions: ["edit"], permission: "settings", roles: MANAGER_ROLES };
}

for (const permission of ["property","residents","billing","maintenance","amenities","visitors"]) {
  supplemental[permission + "-overview"] = { label: permission + " overview", actions: ["export"], permission };
}

export function pageActionCatalog() {
  const pages: Record<string, ActionPage> = { ...supplemental };
  for (const [resource, def] of Object.entries(resources)) {
    if (resource === "unittypes") continue;
    const actions: PageAction[] = def.readOnly ? [] : ["create", "edit"];
    if (!def.readOnly && def.deleteRoles?.length !== 0) actions.push("delete");
    if (decisionPages.has(resource)) actions.push("approve", "reject");
    actions.push("export");
    pages[resource] = { label: forms[resource]?.title ?? resource.replace(/-/g, " "), actions, permission: def.permission };
  }
  return pages;
}
export function pageActionGrants(role: string): SidebarGrants {
  const rules: SidebarGrants = {};
  for (const [resource, page] of Object.entries(pageActionCatalog())) {
    const def = resources[resource];
    if ((def?.readRoles ?? page.roles)?.includes(role) === false) continue;
    for (const action of page.actions) {
      let allowed = action === "delete" ? def?.deleteRoles ?? MANAGER_ROLES : action === "export" ? undefined : def?.writeRoles;
      if (resource === "maintenance-requests" && (action === "approve" || action === "reject")) allowed = MANAGER_ROLES;
      if (resource === "invoices" && action === "create" && !canCreateInvoice({ active: true, role })) continue;
      if (allowed && !allowed.includes(role)) continue;
      const key = actionKey(resource, action);
      const requires = page.permission ? [page.permission] : [];
      if (resource === "staff" && (action === "create" || action === "edit")) requires.push("users");
      rules[key] = { key, requires };
    }
  }
  return rules;
}
