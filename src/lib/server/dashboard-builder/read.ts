import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { HttpError } from "../session";
import { canEditDashboard, canReadPersonalDashboard, requireDashboardAccess } from "./access";
import { systemDashboards } from "./system";

export async function readDashboard(session: Session, id: string) {
  if (id.startsWith("system-")) {
    requireDashboardAccess(session, "system");
    const dashboard = systemDashboards.find(item => item.id === id);
    if (!dashboard) throw new HttpError(404, "Dashboard not found");
    return { ...dashboard, editable: false };
  }
  requireDashboardAccess(session, "personal");
  const dashboard = await prisma.dashboard.findUnique({ where: { id } });
  if (!dashboard || dashboard.archivedAt || !canReadPersonalDashboard(session, dashboard.ownerId)) {
    throw new HttpError(404, "Dashboard not found");
  }
  return { id, revision: dashboard.revision, config: dashboard.config,
    editable: canEditDashboard(session, dashboard.ownerId) };
}
