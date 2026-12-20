import type { ReactNode } from "react";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";

export default function OverviewLayout({ children }: { children: ReactNode }) {
  return <>
    <div style={{ marginBottom: 12 }}><VisitorBreadcrumb /></div>
    {children}
  </>;
}
