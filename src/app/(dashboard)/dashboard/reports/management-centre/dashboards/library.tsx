"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Group, Menu, Select, Skeleton, Stack, TextInput, Tooltip } from "@mantine/core";
import {
  IconArchive, IconArchiveOff, IconArrowUpRight, IconBuildingSkyscraper, IconChartBar,
  IconChartPie, IconClock, IconCoins, IconCopy, IconDots, IconHomeStats, IconLayoutDashboard,
  IconLayoutGrid, IconList, IconSearch, IconStar, IconStarFilled, IconTools, IconUsers, IconX,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { appDayjs } from "@/lib/date-time";
import { dashboardPath as base } from "@/lib/dashboard-builder/permissions";
import { financeDashboards, operationalDashboards } from "@/lib/dashboard-builder/report-menu";
import type { TemplateId } from "@/lib/dashboard-builder/templates";
import { DashboardDesigner, NewDashboardButton } from "./designer";
import { GroupManager } from "./group-manager";
import { DashboardSwitcher, usePersonalDashboards, type DashboardNavigation } from "./switcher";
import overview from "../overview.module.css";
import styles from "./library.module.css";

const reportIcons = {
  "financial-1-type": IconCoins,
  "financial-2-monthly": IconChartBar,
  "financial-3-aging": IconChartPie,
  "financial-4-tower": IconBuildingSkyscraper,
  "operational-1-occupancy": IconHomeStats,
  "operational-2-maintenance": IconTools,
  "operational-3-visitors": IconUsers,
};

export function DashboardLibrary({ userId, system, access, defaultId }: DashboardNavigation & { defaultId: string | null }) {
  const { create: canCreate, archive: canArchive } = access;
  const mm = useTranslation().lang === "mm";
  const [creating, setCreating] = useState<TemplateId>();
  const [compact, setCompact] = useState(false);
  const [search, setSearch] = useState("");
  const [groupId, setGroupId] = useState("personal");
  const [archived, setArchived] = useState(false);
  const [currentDefault, setCurrentDefault] = useState(defaultId);
  const router = useRouter();
  const client = useQueryClient();
  const { list, reports } = usePersonalDashboards(userId, archived, access);
  const shared = useQuery({
    queryKey: ["dashboard-groups", userId],
    queryFn: () => api<{ groups: { id: string; name: string; dashboards: { id: string; name: string }[] }[] }>("/api/management-dashboards/groups"),
    enabled: access.view, retry: false,
  });
  const action = useMutation({
    mutationFn: ({ id, operation }: { id: string; operation: "duplicate" | "archive" | "restore" }) =>
      api<{ id?: string }>("/api/management-dashboards/" + id + (operation === "archive" ? "" : "/" + operation), {
        method: operation === "archive" ? "DELETE" : "POST",
      }),
    onSuccess: (result, input) => {
      void client.invalidateQueries({ queryKey: ["my-dashboards", userId] });
      if (input.operation === "duplicate" && result.id) router.push(base + "/" + result.id);
      if (input.operation === "archive" && input.id === currentDefault) setCurrentDefault(null);
    },
  });
  const preference = useMutation({
    mutationFn: (id: string | null) => api("/api/management-dashboards/preferences/default", {
      method: id ? "PUT" : "DELETE", ...(id ? { json: { dashboardId: id } } : {}),
    }),
    onSuccess: (_result, id) => { setCurrentDefault(id); router.refresh(); },
  });
  if (creating && canCreate) return <DashboardDesigner userId={userId} template={creating} close={() => setCreating(undefined)} />;

  const query = search.trim().toLocaleLowerCase();
  const dashboards = (list.error ? [] : list.data ?? []).filter(item => item.name.toLocaleLowerCase().includes(query));
  const groups = {
    personal: { title: mm ? "ကိုယ်ပိုင်" : "Personal", items: [] as typeof dashboards },
    finance: { title: mm ? "ဘဏ္ဍာရေး အစီရင်ခံစာများ" : "Financial Reports", items: [] as typeof dashboards },
    operations: { title: mm ? "လုပ်ငန်းဆောင်ရွက်မှု အစီရင်ခံစာများ" : "Operational Reports", items: [] as typeof dashboards },
  };
  const reportsByKey = [...financeDashboards, ...operationalDashboards];
  const definition = (id: string) => reportsByKey.find(report => id.startsWith("report-" + report.key + "-"));
  for (const item of dashboards) {
    const report = definition(item.id);
    const group = !report ? groups.personal : report.key.startsWith("financial-") ? groups.finance : groups.operations;
    group.items.push(item);
  }
  const customGroups = shared.data?.groups ?? [];
  const selectedCustom = customGroups.find(group => group.id === groupId);
  const selectedBuiltin = Object.entries(groups).find(([key]) => key === groupId);
  const selectedItems = groupId === "all" ? dashboards : selectedCustom ? dashboards.filter(item => selectedCustom.dashboards.some(dashboard => dashboard.id === item.id)) : selectedBuiltin?.[1].items ?? [];
  const sharedItems = groupId === "all" ? customGroups.flatMap(group => group.dashboards) : selectedCustom?.dashboards ?? [];
  const otherItems = !archived ? [...new Map(sharedItems.filter(item =>
    !(list.data ?? []).some(own => own.id === item.id) && item.name.toLocaleLowerCase().includes(query)).map(item => [item.id, item])).values()] : [];

  const loading = reports.isLoading || list.isLoading;
  const busy = action.isPending || preference.isPending;
  const searchLabel = mm ? "ဒက်ရှ်ဘုတ် ရှာရန်" : "Search dashboards";
  const gridLabel = mm ? "ကွက်ဖြင့်ပြရန်" : "Grid view";
  const listLabel = mm ? "စာရင်းဖြင့်ပြရန်" : "List view";
  const restore = mm ? "ပြန်ယူရန်" : "Restore";
  const archive = mm ? "သိမ်းဆည်းရန်" : "Archive";
  const archivedLabel = mm ? "သိမ်းထားသည်" : "Archived";
  const title = mm ? "ကိုယ်ပိုင်ဒက်ရှ်ဘုတ်များ" : "My Dashboards";
  const error = list.error || action.error || preference.error;

  return <Stack data-management-dashboard className={overview.page}>
    <DashboardSwitcher userId={userId} system={system} access={access} title={title}>
      <Group gap="sm" className={styles.actions}>
        {access.share && <GroupManager />}
        {canCreate && <NewDashboardButton onCreate={setCreating} className={overview.primary}
          label={mm ? "ဒက်ရှ်ဘုတ်အသစ်" : "New dashboard"} />}
      </Group>
    </DashboardSwitcher>

    <div className={styles.toolbar}>
      {canArchive && <div className={styles.toggle} role="group" aria-label={mm ? "အခြေအနေ" : "Dashboard status"}>
        <button type="button" aria-pressed={!archived} onClick={() => setArchived(false)}>
          <IconLayoutDashboard size={17} />{mm ? "လက်ရှိ" : "Active"}
        </button>
        <button type="button" aria-pressed={archived} onClick={() => { setArchived(true); if (selectedCustom) setGroupId("personal"); }}>
          <IconArchive size={17} />{archivedLabel}
        </button>
      </div>}
      <Select className={styles.groupSelect} aria-label={mm ? "အုပ်စုရွေးရန်" : "Select group"}
        data={[{ value: "all", label: mm ? "အုပ်စုအားလုံး" : "All groups" }, ...Object.entries(groups).map(([value, group]) => ({ value, label: group.title })),
          ...(!archived ? customGroups.map(group => ({ value: group.id, label: group.name })) : [])]}
        value={groupId} onChange={value => value && setGroupId(value)} searchable allowDeselect={false}
        maxDropdownHeight={260} nothingFoundMessage={mm ? "အုပ်စု မတွေ့ပါ" : "No groups found"} />
      <TextInput className={styles.search} placeholder={searchLabel} aria-label={searchLabel} value={search}
        leftSection={<IconSearch size={18} />} onChange={event => setSearch(event.currentTarget.value)}
        rightSection={search && <button type="button" className={styles.iconButton} aria-label={mm ? "ရှာဖွေမှု ဖျက်ရန်" : "Clear search"}
          onClick={() => setSearch("")}><IconX size={16} /></button>} />
      <div className={styles.toggle} role="group" aria-label={mm ? "ပြသပုံ" : "View"}>
        <button type="button" aria-pressed={!compact} aria-label={gridLabel} title={gridLabel}
          onClick={() => setCompact(false)}><IconLayoutGrid size={18} /></button>
        <button type="button" aria-pressed={compact} aria-label={listLabel} title={listLabel}
          onClick={() => setCompact(true)}><IconList size={19} /></button>
      </div>
    </div>

    {error && <Alert color="red">{error.message}</Alert>}
    {shared.error && <Alert color="red">{shared.error.message} <Button variant="subtle" onClick={() => shared.refetch()}>Retry</Button></Alert>}
    {loading && <div className={styles.cards} role="status" aria-label={mm ? "ခေတ္တစောင့်ပါ" : "Loading dashboards"}>
      {[1, 2, 3, 4].map(key => <Skeleton key={key} height={145} radius="lg" />)}
    </div>}
    {!loading && !list.error && !selectedItems.length && !otherItems.length && <div className={styles.empty} role="status">
      {query ? <IconSearch size={32} /> : archived ? <IconArchive size={32} /> : <IconLayoutDashboard size={32} />}
      <strong>{query ? (mm ? "ကိုက်ညီသော ဒက်ရှ်ဘုတ် မရှိပါ" : "No matching dashboards")
        : archived ? (mm ? "သိမ်းထားသော ဒက်ရှ်ဘုတ် မရှိပါ" : "No archived dashboards")
        : (mm ? "ဤအုပ်စုတွင် ဒက်ရှ်ဘုတ် မရှိသေးပါ" : "No dashboards in this group yet")}</strong>
      {query && <Button variant="default" onClick={() => setSearch("")}>{mm ? "ရှာဖွေမှု ဖျက်ရန်" : "Clear search"}</Button>}
    </div>}

    {(selectedItems.length > 0 || otherItems.length > 0) && <div data-group={selectedBuiltin?.[0] ?? "personal"}>
      <h2 className={styles.groupTitle}>{groupId === "all" ? (mm ? "အုပ်စုအားလုံး" : "All groups") : selectedBuiltin?.[1].title ?? selectedCustom?.name}<span>{selectedItems.length + otherItems.length}</span></h2>
      <ul className={compact ? styles.list : styles.cards}>
        {selectedItems.map(item => {
          const report = definition(item.id);
          const Icon = report ? reportIcons[report.key] : IconLayoutDashboard;
          const selected = !archived && currentDefault === item.id;
          const Star = selected ? IconStarFilled : IconStar;
          const starLabel = selected ? (mm ? "မူလသတ်မှတ်ချက် ဖယ်ရန်" : "Clear default") : (mm ? "မူလအဖြစ် သတ်မှတ်ရန်" : "Set default");
          const date = item.archivedAt ?? item.updatedAt;
          return <li key={item.id} className={styles.card} data-default={selected || undefined}>
            <span className={styles.symbol}><Icon size={22} stroke={1.8} /></span>
            <div className={styles.controls}>
              {archived ? canArchive && <button type="button" className={styles.restore} disabled={busy}
                onClick={() => action.mutate({ id: item.id, operation: "restore" })}><IconArchiveOff size={16} />{restore}</button>
                : <>
                  <Tooltip label={starLabel} withArrow>
                    <button type="button" className={styles.iconButton} aria-pressed={selected} aria-label={starLabel + ", " + item.name}
                      disabled={busy} onClick={() => preference.mutate(selected ? null : item.id)}>
                      <Star size={18} />{selected && <span>{mm ? "မူလ" : "Default"}</span>}
                    </button>
                  </Tooltip>
                  {(canCreate || canArchive) && <Menu position="bottom-end" shadow="md" radius="md" width={175}>
                    <Menu.Target>
                      <button type="button" className={styles.iconButton} disabled={busy} aria-label={(mm ? "လုပ်ဆောင်ရန် " : "Actions for ") + item.name}>
                        <IconDots size={20} />
                      </button>
                    </Menu.Target>
                    <Menu.Dropdown>
                      {canCreate && <Menu.Item leftSection={<IconCopy size={16} />}
                        onClick={() => action.mutate({ id: item.id, operation: "duplicate" })}>{mm ? "မိတ္တူပွားရန်" : "Duplicate"}</Menu.Item>}
                      {canArchive && <Menu.Item color="red" leftSection={<IconArchive size={16} />} onClick={() => {
                        if (window.confirm(mm ? item.name + " ကို သိမ်းထားမလား။ နောက်မှ ပြန်ယူနိုင်ပါတယ်။" : 'Archive "' + item.name + '"? You can restore it later.'))
                          action.mutate({ id: item.id, operation: "archive" });
                      }}>{archive}</Menu.Item>}
                    </Menu.Dropdown>
                  </Menu>}
                </>}
            </div>
            {archived ? <strong className={styles.name}>{item.name}</strong>
              : <Link className={styles.name} href={base + "/" + item.id} prefetch={false}>{item.name}</Link>}
            <time className={styles.date} dateTime={date} title={appDayjs(date).format("D MMM YYYY, h:mm A")}>
              <IconClock size={14} />{archived ? archivedLabel : mm ? "ပြင်ဆင်ချိန်" : "Updated"} {appDayjs(date).format("D MMM YYYY")}
              {!archived && <IconArrowUpRight size={17} className={styles.arrow} />}
            </time>
          </li>;
        })}
        {otherItems.map(item => <li key={item.id} className={styles.card}>
          <span className={styles.symbol}><IconLayoutDashboard size={22} stroke={1.8} /></span>
          <Link className={styles.name} href={base + "/" + item.id} prefetch={false}>{item.name}</Link>
          <span className={styles.date}>{mm ? "မျှဝေထားသည်" : "Shared dashboard"}<IconArrowUpRight size={17} className={styles.arrow} /></span>
        </li>)}
      </ul>
    </div>}
  </Stack>;
}
