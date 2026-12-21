"use client";

import { createContext, useContext, type ReactNode } from "react";

const InvoiceCreationAccess = createContext(false);

export function InvoiceCreationProvider({ allowed, children }: { allowed: boolean; children: ReactNode }) {
  return <InvoiceCreationAccess.Provider value={allowed}>{children}</InvoiceCreationAccess.Provider>;
}

export function useCanCreateInvoice() {
  return useContext(InvoiceCreationAccess);
}
