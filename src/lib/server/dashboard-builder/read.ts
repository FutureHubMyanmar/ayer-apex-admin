import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { HttpError } from "../session";
import { canEditDashboard, canReadPersonalDashboard, requireDashboardAccess } from "./access";
import { systemDashboards } from "./system";
import { builtInGroupState, canReadGroupedDashboard, canReadSystemGroup, dashboardBuiltInGroup } from "./groups";

export async function readDashboard(session: Session, id: string) {
  const group = dashboardBuiltInGroup(id);
  const state = group ? await builtInGroupState(session) : null;
  const allowed = group && state && (id.startsWith("system-") ? canReadSystemGroup(session, group, state) : state.allowed[group]);
  if (group && !allowed && !(id.startsWith("report-") && await canReadGroupedDashboard(session, id))) {
    throw new HttpError(404, "Dashboard not found");
  }
  if (id.startsWith("system-")) {
    requireDashboardAccess(session);
    const dashboard = systemDashboards.find(item => item.id === id);
    if (!dashboard) throw new HttpError(404, "Dashboard not found");
    return { ...dashboard, editable: false };
  }
  requireDashboardAccess(session);
  const dashboard = await prisma.dashboard.findUnique({ where: { id } });
  if (!dashboard || dashboard.archivedAt || !(canReadPersonalDashboard(session, dashboard.ownerId) || await canReadGroupedDashboard(session, id))) {
    throw new HttpError(404, "Dashboard not found");
  }
  return { id, revision: dashboard.revision, config: dashboard.config,
    published: dashboard.published, editable: canEditDashboard(session, dashboard.ownerId) };
}
