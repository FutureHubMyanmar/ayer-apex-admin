"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Group, Menu, Text, UnstyledButton } from "@mantine/core";
import { IconCheck, IconChevronDown, IconClipboardList, IconCoins, IconFolders, IconLayoutGrid, IconUser } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { dashboardHref, dashboardMenu, dashboardPath, type DashboardAccess } from "@/lib/dashboard-builder/permissions";
import { dashboardMenuItems } from "@/lib/dashboard-builder/report-menu";
import styles from "./workspace.module.css";

type Item = { id: string; name: string };
type PersonalDashboard = Item & { updatedAt: string; archivedAt: string | null };
export type DashboardNavigation = { userId: string; system: Item[]; access: DashboardAccess };

export function usePersonalDashboards(userId: string, archived: boolean, access: DashboardAccess) {
  // Finish initialization before listing, including when the library and the menu mount together.
  const reports = useQuery({
    queryKey: ["initialize-report-dashboards", userId],
    queryFn: () => api<{ count: number }>("/api/management-dashboards/reports", { method: "POST" }),
    enabled: access.create, staleTime: Infinity, retry: false,
  });
  const list = useQuery({
    queryKey: ["my-dashboards", userId, archived],
    queryFn: () => api<PersonalDashboard[]>("/api/management-dashboards" + (archived ? "?archived=true" : "")),
    enabled: access.personal && !reports.isLoading, retry: false,
  });
  return { list, reports };
}

export function DashboardSwitcher({ userId, system, access, id, title, dirty, children }: DashboardNavigation & {
  id?: string; title: string; dirty?: boolean; children: ReactNode;
}) {
  const mm = useTranslation().lang === "mm";
  const params = useSearchParams();
  const filters = new URLSearchParams();
  for (const key of ["month", "tower"]) {
    const value = params.get(key);
    if (value) filters.set(key, value);
  }
  const query = filters.size ? "?" + filters : "";
  const { list: personal, reports } = usePersonalDashboards(userId, false, access);
  const items = access.personal && !personal.error ? personal.data ?? [] : [];
  const shared = useQuery({
    queryKey: ["dashboard-groups", userId],
    queryFn: () => api<{ builtinAccess: Record<string, boolean>; groups: { id: string; name: string; dashboards: Item[] }[] }>("/api/management-dashboards/groups"),
    enabled: access.view, retry: false,
  });
  const { standalone, finance, operations, other } = dashboardMenuItems(items, system);
  const groups = [
    { label: mm ? "စနစ်ဒက်ရှ်ဘုတ်များ" : "System Dashboards", items: shared.data?.builtinAccess["builtin-system"] ? standalone : [], icon: IconLayoutGrid },
    ...(shared.data?.groups ?? []).map(group => ({ label: group.name, items: group.dashboards, icon: IconLayoutGrid, showEmpty: false, id: group.id })),
    { label: mm ? "ဘဏ္ဍာရေး အစီရင်ခံစာများ" : "Financial Reports", items: shared.data?.builtinAccess["builtin-financial"] ? finance : [], icon: IconCoins },
    { label: mm ? "လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာများ" : "Operational Reports", items: shared.data?.builtinAccess["builtin-operational"] ? operations : [], icon: IconClipboardList },
    { label: mm ? "ကိုယ်ပိုင်ဒက်ရှ်ဘုတ်များ" : "My Dashboards", items: other, icon: IconUser,
      showEmpty: access.personal && !items.length },
  ].filter(group => group.items.length || group.showEmpty);
  const confirmLeave = (event: React.MouseEvent) => {
    if (dirty && !window.confirm("Leave this dashboard without saving your changes?")) event.preventDefault();
  };
  const selector = <div className={styles.heading}>
    <Text size="xs" fw={600} c="dimmed">{mm ? dashboardMenu.mm : dashboardMenu.en}</Text>
    <Menu position="bottom-start" offset={6} shadow="md" width="min(410px, calc(100vw - 32px))" loop>
      <Menu.Target>
        <UnstyledButton className={styles.selector} aria-label={(mm ? "ဒက်ရှ်ဘုတ် ရွေးရန် " : "Switch dashboard, ") + title}>
          <span>{title}</span><IconChevronDown size={20} aria-hidden />
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className={styles.dropdown}>
        {groups.map(({ label, items, icon: Icon, ...group }, index) => <Fragment key={"id" in group ? group.id : label}>
          {index > 0 && <Menu.Divider />}
          <Menu.Label className={styles.groupLabel}>{label}</Menu.Label>
          {items.map(item => <Menu.Item key={item.id} component={Link} href={dashboardHref(item.id) + query} prefetch={false}
            onClick={confirmLeave} aria-current={item.id === id ? "page" : undefined} className={styles.option}
            leftSection={<Icon size={17} />} rightSection={item.id === id && <IconCheck size={16} />}>
            {item.name}
          </Menu.Item>)}
          {!items.length && <Text size="xs" c="dimmed" px="sm" py="xs">
            {personal.isLoading || reports.isFetching ? "Loading…" : personal.error ? "Could not load dashboards." : mm ? "ဒက်ရှ်ဘုတ် မရှိသေးပါ" : "No personal dashboards yet"}
          </Text>}
        </Fragment>)}
        {reports.error && <Menu.Item color="red" onClick={() => reports.refetch()}>Retry loading report dashboards</Menu.Item>}
        {shared.error && <Menu.Item color="red" onClick={() => shared.refetch()}>Retry loading dashboard groups</Menu.Item>}
        {access.personal && id && <><Menu.Divider />
          <Menu.Item component={Link} href={dashboardPath + "?browse=1"} onClick={confirmLeave} leftSection={<IconFolders size={17} />}>
            {mm ? "ကိုယ်ပိုင်ဒက်ရှ်ဘုတ်များ စီမံရန်" : "Manage my dashboards"}
          </Menu.Item></>}
      </Menu.Dropdown>
    </Menu>
  </div>;
  return <Group justify="space-between" className={styles.commandBar} gap="sm">
    {selector}
    {children}
  </Group>;
}
