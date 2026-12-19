import type { Prisma } from "@prisma/client";
import type { Session } from "next-auth";
import { canReadServices } from "@/lib/service-permissions";

export const VISITOR_INVITE_CREATED = "VISITOR_INVITE_CREATED";

export function dashboardNotificationScope(session: Session): Prisma.NotificationWhereInput | null {
  const services = canReadServices(session);
  const visitors = session.user.active === true && session.user.permissions?.includes("visitors");
  if (!services && !visitors) return null;

  return {
    userId: session.user.id,
    ...(!services ? { type: VISITOR_INVITE_CREATED } : !visitors ? { type: { not: VISITOR_INVITE_CREATED } } : {}),
  };
}
