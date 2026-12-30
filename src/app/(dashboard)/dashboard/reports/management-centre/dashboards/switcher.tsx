"use client";

import Link from "next/link";
import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { Menu, Text, UnstyledButton } from "@mantine/core";
import { IconCheck, IconChevronDown, IconFolders, IconLayoutGrid, IconUser } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { dashboardPath, type DashboardAccess } from "@/lib/dashboard-builder/permissions";
import styles from "./workspace.module.css";

type Item = { id: string; name: string };
export type DashboardNavigation = { userId: string; system: Item[]; access: DashboardAccess };

export function usePersonalDashboards(userId: string, archived: boolean, enabled = true) {
  return useQuery({
    queryKey: ["my-dashboards", userId, archived],
    queryFn: () => api<Item[]>("/api/management-dashboards" + (archived ? "?archived=true" : "")),
    enabled, retry: false,
  });
}

export function DashboardSwitcher({ userId, system, access, id, title, dirty }: DashboardNavigation & {
  id?: string; title: string; dirty?: boolean;
}) {
  const mm = useTranslation().lang === "mm";
  const personal = usePersonalDashboards(userId, false, access.personal);
  const groups = [
    ...(access.system ? [{ label: mm ? "စနစ်ဒက်ရှ်ဘုတ်များ" : "System Dashboards", items: system, icon: IconLayoutGrid }] : []),
    ...(access.personal ? [{ label: mm ? "ကိုယ်ပိုင်ဒက်ရှ်ဘုတ်များ" : "My Dashboards", items: personal.error ? [] : personal.data ?? [], icon: IconUser }] : []),
  ];
  const confirmLeave = (event: React.MouseEvent) => {
    if (dirty && !window.confirm("Leave this dashboard without saving your changes?")) event.preventDefault();
  };
  return <div className={styles.heading}>
    <Text size="xs" fw={600} c="dimmed">{mm ? "စီမံခန့်ခွဲမှု ဒက်ရှ်ဘုတ်" : "Management Dashboard"}</Text>
    <Menu position="bottom-start" offset={6} shadow="md" width="min(360px, calc(100vw - 32px))" loop>
      <Menu.Target>
        <UnstyledButton className={styles.selector} aria-label={(mm ? "ဒက်ရှ်ဘုတ် ရွေးရန် " : "Switch dashboard, ") + title}>
          <span>{title}</span><IconChevronDown size={20} aria-hidden />
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className={styles.dropdown}>
        {groups.map(({ label, items, icon: Icon }, index) => <Fragment key={label}>
          {index > 0 && <Menu.Divider />}
          <Menu.Label className={styles.groupLabel}>{label}</Menu.Label>
          {items.map(item => <Menu.Item key={item.id} component={Link} href={dashboardPath + "/" + item.id}
            onClick={confirmLeave} aria-current={item.id === id ? "page" : undefined} className={styles.option}
            leftSection={<Icon size={17} />} rightSection={item.id === id && <IconCheck size={16} />}>
            {item.name}
          </Menu.Item>)}
          {!items.length && <Text size="xs" c="dimmed" px="sm" py="xs">
            {personal.isLoading ? "Loading…" : personal.error ? "Could not load dashboards." : mm ? "ဒက်ရှ်ဘုတ် မရှိသေးပါ" : "No personal dashboards yet"}
          </Text>}
        </Fragment>)}
        {access.personal && id && <><Menu.Divider />
          <Menu.Item component={Link} href={dashboardPath + "?browse=1"} onClick={confirmLeave} leftSection={<IconFolders size={17} />}>
            {mm ? "ကိုယ်ပိုင်ဒက်ရှ်ဘုတ်များ စီမံရန်" : "Manage my dashboards"}
          </Menu.Item></>}
      </Menu.Dropdown>
    </Menu>
  </div>;
}
