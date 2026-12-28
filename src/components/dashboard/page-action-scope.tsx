"use client";

import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";
import { actionKey, pageResource, type PageAction } from "@/lib/page-actions";

const Denied = createContext<readonly string[]>([]);
export function usePageActions(resource?: string) {
  const denied = useContext(Denied);
  const current = pageResource(usePathname());
  return (action: PageAction) => !denied.includes(actionKey(resource ?? current ?? "", action));
}

export function PageActionScope({ denied, children }: { denied: string[]; children: React.ReactNode }) {
  const current = pageResource(usePathname());
  const selectors: string[] = [];
  for (const key of denied) {
    const match = /^action:([a-z0-9-]+):(create|edit|delete|approve|reject|export)$/.exec(key);
    if (!match) continue;
    const [, resource, action] = match;
    selectors.push(`[data-action-resource="${resource}"][data-page-action="${action}"]`);
    if (resource === current) selectors.push(`[data-page-action="${action}"]:not([data-action-resource])`);
  }
  return <Denied.Provider value={denied}>
    {selectors.length > 0 && <style>{selectors.join(",") + "{display:none!important}"}</style>}
    {children}
  </Denied.Provider>;
}
