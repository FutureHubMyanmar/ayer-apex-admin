import { dashboardPath } from "./dashboard-builder/permissions";
import { menuDashboards, vipVisitor } from "./menu-dashboards";
import { menuPages, sectionKey, sectionPermission, sidebarModuleKey, sidebarModules } from "./sidebar-menu";
import { PERMISSIONS } from "./client/fields/admin";

export type SidebarGrant = { key: string; parent?: string; requires: string[] };
export type SidebarGrants = Record<string, SidebarGrant>;

export const sidebarCell = (key: string, parent?: string) => parent ? parent + "|" + key : key;

export function sidebarGrants(role: string, integrations: boolean, permissions: string[] = []): SidebarGrants {
  const session = { expires: "", user: { id: "", role, active: true, permissions: PERMISSIONS } };
  const rules: SidebarGrants = Object.create(null);
  for (const { href } of sidebarModules) {
    const parent = sectionKey(href);
    const permission = sectionPermission(href);
    // A system-only role must not gain personal access by showing its menu.
    const requires = href === dashboardPath
      ? ["reports", "dashboard.view", permissions.includes("dashboard.system.view") ? "dashboard.system.view" : "dashboard.my.view"]
      : permission ? [permission] : [];
    rules[parent] = { key: parent, requires };
    const config = menuDashboards[sidebarModuleKey(href)];
    for (const page of menuPages(href, session, integrations)) {
      const source = config?.sources.find(item => item.href === page.href);
      const extra = page.href === vipVisitor.href ? "maintenance" : source?.permission;
      rules[sidebarCell(page.href, parent)] = { key: page.href, parent,
        requires: extra && !requires.includes(extra) ? [...requires, extra] : requires };
    }
  }
  return rules;
}

type RoleState = { permissions: string[]; hidden: string[] };

export function sidebarDraft(role: RoleState, rules: SidebarGrants, changes: Record<string, boolean>) {
  const permissions = new Set(role.permissions);
  const hidden = new Set(role.hidden);
  const opened = new Set<string>();
  const known = Object.entries(changes).filter(([cell]) => Object.hasOwn(rules, cell));
  for (const [cell, enabled] of known) {
    if (!enabled) continue;
    const rule = rules[cell];
    rule.requires.forEach(permission => permissions.add(permission));
    opened.add(rule.key);
    if (rule.parent) opened.add(rule.parent);
  }
  // A single child can grant a whole module. Keep its other newly available links hidden.
  const rulesList = Object.values(rules);
  const preserved = new Set(rulesList.filter(rule =>
    rule.requires.every(p => role.permissions.includes(p)) || (rule.parent && changes[rule.parent])
  ).map(rule => rule.key));
  for (const rule of rulesList) {
    if (!rule.key.startsWith("action:") && rule.requires.every(p => permissions.has(p)) && !preserved.has(rule.key) && !opened.has(rule.key)) hidden.add(rule.key);
  }
  for (const key of opened) hidden.delete(key);
  for (const [cell, enabled] of known) if (!enabled) hidden.add(rules[cell].key);
  return { permissions, hidden };
}
