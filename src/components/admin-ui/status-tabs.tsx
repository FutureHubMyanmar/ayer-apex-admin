"use client";

import { Badge, Menu } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useVisibleTabs } from "@/hooks/use-visible-tabs";
import styles from "./status-tabs.module.css";

type FilterItem = { value: string; label: string; count: number | string };

export type StatusTabsProps = {
  label?: string;
  items: FilterItem[];
  value: string | null;
  onChange: (value: string) => void;
};

export function StatusTabs({ label, items, value, onChange }: StatusTabsProps) {
  const { lang } = useTranslation();
  const { container, measure, visible } = useVisibleTabs<HTMLDivElement>(items.length);
  const overflow = items.slice(visible);
  const more = <>{lang === "mm" ? "နောက်ထပ်" : "More"}<IconChevronDown size={14} aria-hidden /></>;
  const count = (item: FilterItem) => (
    <Badge size="xs" variant="filled" color={value === item.value ? "var(--ayer-accent)" : "gray"}>{item.count}</Badge>
  );

  return (
    <div ref={container} className={styles.statusTabs} data-filter-tabs role="group" aria-label={label}>
      <div ref={measure} className={styles.measure} aria-hidden="true">
        {items.map(item => <span key={item.value} className={styles.tab}>{item.label}{count(item)}</span>)}
        <span className={styles.tab}>{more}</span>
      </div>
      {items.slice(0, visible).map(item => (
        <button key={item.value} type="button" className={styles.tab} aria-pressed={value === item.value}
          onClick={() => onChange(item.value)}>
          {item.label}{count(item)}
        </button>
      ))}
      {overflow.length > 0 && (
        <Menu position="bottom-end" withinPortal>
          <Menu.Target>
            <button type="button" className={styles.tab} data-active={overflow.some(item => item.value === value)}>
              {more}
            </button>
          </Menu.Target>
          <Menu.Dropdown mah="65dvh" maw="90vw" style={{ overflowY: "auto" }}>
            {overflow.map(item => (
              <Menu.Item key={item.value} rightSection={count(item)} aria-current={item.value === value}
                onClick={() => onChange(item.value)}>
                {item.label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
      )}
    </div>
  );
}
