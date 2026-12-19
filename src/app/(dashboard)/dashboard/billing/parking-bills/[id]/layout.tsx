import type { ReactNode } from "react";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";

export default function DetailLayout({ children }: { children: ReactNode }) {
  return <VisitorDetailLayout>{children}</VisitorDetailLayout>;
}
