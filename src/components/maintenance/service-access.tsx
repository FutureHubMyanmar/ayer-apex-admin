"use client";

import { createContext, useContext } from "react";
import type { Session } from "next-auth";
import { canManageServices } from "@/lib/service-permissions";

const ServiceAccess = createContext<Session | null>(null);
export function ServiceAccessProvider({ session, children }: { session: Session; children: React.ReactNode }) {
  return <ServiceAccess.Provider value={session}>{children}</ServiceAccess.Provider>;
}
export function useServiceAccess() {
  return { canManage: canManageServices(useContext(ServiceAccess)) };
}
