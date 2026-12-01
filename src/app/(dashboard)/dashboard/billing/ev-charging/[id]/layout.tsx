import type { ReactNode } from "react";
import { DetailTypography } from "@/components/crud/detail-typography";

export default function DetailLayout({ children }: { children: ReactNode }) {
  return <DetailTypography>{children}</DetailTypography>;
}
