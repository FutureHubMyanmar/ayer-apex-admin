import type { Session } from "next-auth";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";
import { systemDashboards } from "./system";

export function dashboardNavigation(session: Session) {
  const access = dashboardAccess(session);
  const userId = JSON.stringify([session.user.id, session.user.role, [...(session.user.permissions ?? [])].sort()]);
  const system = access.system ? systemDashboards.map(({ id, name }) => ({ id, name })) : [];
  return { userId, access, system };
}
