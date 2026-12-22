import type { Session } from "next-auth";

export function rolePermissions(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((p): p is string => typeof p === "string") : [];
}

export function canReadServices(session?: Session | null) {
  return session?.user.active === true && session.user.permissions?.includes("maintenance") === true;
}

export function canManageServices(session?: Session | null) {
  return canReadServices(session) && ["Super Admin", "Admin", "Manager"].includes(session?.user.role ?? "");
}

export function canReportServices(session?: Session | null) {
  return canManageServices(session) && session?.user.permissions?.includes("reports") === true;
}

export function taskAssignedToUser(userId: string) {
  const staff = { userId, status: "Active" };
  return { OR: [{ staff }, { assignees: { some: { staff } } }, { technician: { mobileStaff: staff } }] };
}

export function serviceRequestScope(session: Session) {
  if (!canReadServices(session)) return { id: { in: [] as string[] } };
  return canManageServices(session) ? {} : { workOrders: { some: taskAssignedToUser(session.user.id) } };
}
