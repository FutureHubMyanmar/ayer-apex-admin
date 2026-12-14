"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import visitorStyles from "@/app/(dashboard)/dashboard/visitors/registration/[id]/visitor-pass-detail.module.css";
import styles from "./visitor-detail-layout.module.css";

/** Reuse the visitor detail page shell while leaving edit pages to their form layout. */
export function VisitorDetailLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.endsWith("/edit")) return <>{children}</>;
  return <div className={`${visitorStyles.page} ${styles.detail}`}>{children}</div>;
}
