import type { Session } from "next-auth";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";
import { HttpError } from "../session";

export function requireDashboardAccess(session: Session, permission?: "personal" | "system" | "create" | "archive" | "export") {
  const access = dashboardAccess(session);
  if (!access.view || (permission && !access[permission])) {
    throw new HttpError(403, "Dashboard permission required");
  }
}

export function canEditDashboard(session: Session, ownerId: string) {
  const access = dashboardAccess(session);
  return access.editAny || (access.create && session.user.id === ownerId);
}

export function canReadPersonalDashboard(session: Session, ownerId: string) {
  const access = dashboardAccess(session);
  return access.personal && (session.user.id === ownerId || access.editAny);
}
