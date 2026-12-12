import type { Session } from "next-auth";

export function canManageAquara(user: Session["user"] | undefined) {
  return !!user?.active && (user.role === "Admin" || user.role === "Super Admin")
    && !!user.permissions?.includes("settings");
}
