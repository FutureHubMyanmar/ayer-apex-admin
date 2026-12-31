import type { Session } from "next-auth";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";
import { systemDashboards } from "./system";
import { builtInGroupState, canReadSystemGroup, dashboardBuiltInGroup } from "./groups";

export async function dashboardNavigation(session: Session) {
  const access = dashboardAccess(session);
  const userId = JSON.stringify([session.user.id, session.user.role, [...(session.user.permissions ?? [])].sort()]);
  const groups = await builtInGroupState(session);
  const system = systemDashboards.filter(item => {
    const group = dashboardBuiltInGroup(item.id);
    return group && canReadSystemGroup(session, group, groups);
  }).map(({ id, name }) => ({ id, name }));
  return { userId, access, system };
}
