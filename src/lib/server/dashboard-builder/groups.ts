import type { Session } from "next-auth";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";

export const groupPrefix = "dashboard-group:";
export const groupSchema = z.object({
  name: z.string().trim().min(1).max(100),
  ownerId: z.string().min(1),
  dashboards: z.array(z.string().min(1).max(100)).max(100),
  roles: z.array(z.string().min(1).max(100)).max(100),
  users: z.array(z.string().min(1).max(100)).max(500),
}).strict();
export type DashboardGroup = z.infer<typeof groupSchema>;

export const builtInGroups = [
  { id: "builtin-system", name: "System Dashboards" },
  { id: "builtin-financial", name: "Financial Reports" },
  { id: "builtin-operational", name: "Operational Reports" },
] as const;
export type BuiltInGroupId = typeof builtInGroups[number]["id"];
export const builtInAccessSchema = z.object({
  roles: z.array(z.string().min(1).max(100)).max(100),
  users: z.array(z.string().min(1).max(100)).max(500),
}).strict();

export function dashboardBuiltInGroup(id: string): BuiltInGroupId | undefined {
  if (id === "system-executive" || id === "system-operations") return "builtin-system";
  if (id.startsWith("system-finance") || /^report-financial-[1-4]-(type|monthly|aging|tower)-[a-f0-9]{32}$/.test(id)) return "builtin-financial";
  if (id.startsWith("system-operational-") || /^report-operational-[1-3]-(occupancy|maintenance|visitors)-[a-f0-9]{32}$/.test(id)) return "builtin-operational";
}

export async function builtInGroupState(session: Session) {
  const access = dashboardAccess(session);
  const defaults: Record<BuiltInGroupId, boolean> = {
    "builtin-system": access.system,
    "builtin-financial": access.system || access.personal,
    "builtin-operational": access.personal,
  };
  const configured = new Set<BuiltInGroupId>();
  if (!access.view) return { allowed: Object.fromEntries(builtInGroups.map(group => [group.id, false])) as Record<BuiltInGroupId, boolean>, configured };
  const settings = await prisma.setting.findMany({ where: { key: { in: builtInGroups.map(group => groupPrefix + group.id) } } });
  for (const setting of settings) {
    const id = setting.key.slice(groupPrefix.length) as BuiltInGroupId;
    configured.add(id);
    const parsed = builtInAccessSchema.safeParse(setting.value);
    defaults[id] = parsed.success && (parsed.data.users.includes(session.user.id) ||
      (!!session.user.role && parsed.data.roles.includes(session.user.role)));
  }
  return { allowed: defaults, configured };
}

export async function builtInGroupAccess(session: Session) {
  return (await builtInGroupState(session)).allowed;
}

export function canReadSystemGroup(session: Session, group: BuiltInGroupId, state: Awaited<ReturnType<typeof builtInGroupState>>) {
  return state.allowed[group] && (state.configured.has(group) || (group !== "builtin-operational" && dashboardAccess(session).system));
}

export function canViewGroup(session: Session, group: DashboardGroup) {
  return dashboardAccess(session).view && (group.ownerId === session.user.id ||
    group.users.includes(session.user.id) || (!!session.user.role && group.roles.includes(session.user.role)));
}

export async function visibleDashboardGroups(session: Session) {
  if (!dashboardAccess(session).view) return [];
  const settings = await prisma.setting.findMany({ where: { key: { startsWith: groupPrefix } } });
  return settings.flatMap(setting => {
    const group = groupSchema.safeParse(setting.value);
    return group.success && canViewGroup(session, group.data)
      ? [{ id: setting.key.slice(groupPrefix.length), ...group.data }] : [];
  });
}

export async function canReadGroupedDashboard(session: Session, id: string) {
  return (await visibleDashboardGroups(session)).some(group => group.dashboards.includes(id));
}
