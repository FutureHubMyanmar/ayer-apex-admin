"use client";

import type { ReactNode } from "react";
import { Tabs } from "@mantine/core";
import { PageHeading } from "./page-heading";
import { StatisticCards, type StatisticCard } from "./statistic-cards";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "@/components/property/property-detail.module.css";

export type RecordDetailProps = {
  breadcrumbs: { label: string; href?: string }[];
  title: string;
  subtitle: ReactNode;
  actions?: ReactNode;
  cards: StatisticCard[];
  tabs?: { id: string; label: string }[];
  tab?: string;
  onChange?: (tab: string) => void;
  children: ReactNode;
};

export function RecordDetail({ breadcrumbs, title, subtitle, actions, cards, tabs, tab, onChange, children }: RecordDetailProps) {
  return <div className={styles.page}>
    <PageHeading breadcrumb={<VisitorBreadcrumb items={breadcrumbs} />} title={title} subtitle={subtitle}
      action={actions && <div className={styles.headerActions}>{actions}</div>} />
    <StatisticCards cards={cards} />
    {tabs && tabs.length > 1 && <Tabs value={tab} onChange={value => value && onChange?.(value)} color="#b0163f"
      classNames={{ list: styles.tabList, tab: styles.tab }}>
      <Tabs.List>{tabs.map(entry => <Tabs.Tab key={entry.id} value={entry.id}>{entry.label}</Tabs.Tab>)}</Tabs.List>
    </Tabs>}
    {children}
  </div>;
}
