import type { Session } from "next-auth";
import { ADMIN_ROLES } from "@/lib/server/session";

export function canManageHikCentral(session: Session | null) {
  return process.env.INTEGRATION_HIKCENTRAL_PERSON_ENABLED === "true"
    && !!session?.user.active && ADMIN_ROLES.includes(session.user.role ?? "");
}
