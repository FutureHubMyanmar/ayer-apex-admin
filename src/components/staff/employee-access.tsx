"use client";

import { createContext, useContext, type ReactNode } from "react";

type EmployeePermissions = { canManage: boolean };

const EmployeeAccess = createContext<EmployeePermissions>({ canManage: false });

export function EmployeeAccessProvider({ value, children }: {
  value: EmployeePermissions;
  children: ReactNode;
}) {
  return <EmployeeAccess.Provider value={value}>{children}</EmployeeAccess.Provider>;
}

export const useEmployeeAccess = () => useContext(EmployeeAccess);
