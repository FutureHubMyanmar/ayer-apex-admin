"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import { useTranslation } from "@/hooks/useTranslation";
import styles from "@/components/property/property-detail.module.css";

export function SettingsDetail({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const mm = useTranslation().lang === "mm";
  const master = usePathname().startsWith("/dashboard/master-setting/");
  return <VisitorDetailLayout><div className={styles.page}>
    <PageHeading title={title} subtitle={subtitle} breadcrumb={<VisitorBreadcrumb items={[
      master ? { label: mm ? "အခြေခံဆက်တင်များ" : "Master Setting", href: "/dashboard/overview/master-setting" }
        : { label: mm ? "ဆက်တင်များ" : "Settings", href: "/dashboard/overview/settings" }, { label: title },
    ]} />} />
    {children}
  </div></VisitorDetailLayout>;
}
