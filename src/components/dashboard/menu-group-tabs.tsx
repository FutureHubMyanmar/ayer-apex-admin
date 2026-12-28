"use client";

import { useRef, useState } from "react";
import { useIsomorphicEffect } from "@mantine/hooks";
import { Menu, Tabs, UnstyledButton } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import styles from "./sidebar-permission-matrix.module.css";

type Group = { id: string; label: string };

export function MenuGroupTabs({ groups, selected, onSelect, mm }: {
  groups: Group[]; selected: string; onSelect: (id: string) => void; mm: boolean;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLDivElement>(null);
  const [visibleIds, setVisibleIds] = useState<string[]>([selected]);
  // Permission edits also re-render the parent. Only remeasure when the tab labels or layout change.
  const signature = JSON.stringify(groups.map(({ id, label }) => [id, label]));
  const moreLabel = mm ? "နောက်ထပ်" : "More";
  const moreContent = <>{moreLabel}<IconChevronDown size={15} aria-hidden /></>;

  useIsomorphicEffect(() => {
    const container = bar.current!;
    const items = Array.from(ruler.current!.children);
    const more = items.pop()!;
    function measure() {
      const available = container.clientWidth;
      if (!available) return;
      const widths = items.map(item => item.getBoundingClientRect().width);
      let ids = items.map(item => item.getAttribute("data-id")!);
      if (widths.reduce((sum, width) => sum + width, 0) > available) {
        let remaining = available - more.getBoundingClientRect().width;
        remaining -= widths[ids.indexOf(selected)];
        const keep = new Set([selected]);
        for (const [index, id] of ids.entries()) {
          if (id === selected) continue;
          if (widths[index] > remaining) break;
          keep.add(id);
          remaining -= widths[index];
        }
        ids = ids.filter(id => keep.has(id));
      }
      setVisibleIds(previous => ids.length === previous.length && ids.every((id, i) => previous[i] === id) ? previous : ids);
    }
    measure();
    const observer = new ResizeObserver(measure);
    [container, more, ...items].forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [signature, selected, moreLabel]);

  const overflow = groups.filter(group => !visibleIds.includes(group.id));
  return <div className={styles.tabBar} ref={bar}>
    <div ref={ruler} className={styles.ruler} aria-hidden="true">
      {groups.map(group => <span className={styles.tab} key={group.id} data-id={group.id}>{group.label}</span>)}
      <span className={styles.more}>{moreContent}</span>
    </div>
    <Tabs.List aria-label={mm ? "မီနူးအုပ်စု" : "Menu groups"} className={styles.tabs}>
      {groups.filter(group => visibleIds.includes(group.id)).map(group =>
        <Tabs.Tab key={group.id} value={group.id} className={styles.tab} title={group.label}>{group.label}</Tabs.Tab>)}
    </Tabs.List>
    {overflow.length > 0 && <Menu position="bottom-end" withinPortal>
      <Menu.Target><UnstyledButton className={styles.more}>{moreContent}</UnstyledButton></Menu.Target>
      <Menu.Dropdown className={styles.dropdown}>{overflow.map(group =>
        <Menu.Item key={group.id} onClick={() => onSelect(group.id)}>{group.label}</Menu.Item>)}</Menu.Dropdown>
    </Menu>}
  </div>;
}
