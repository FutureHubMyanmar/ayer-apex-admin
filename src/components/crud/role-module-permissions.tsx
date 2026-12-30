"use client";

import { useState } from "react";
import { Button, Switch, Tabs } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { useQuery } from "@tanstack/react-query";
import { IconCheck, IconX } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { dashboardPermissions } from "@/lib/dashboard-builder/permissions";
import { PERMISSIONS } from "@/lib/client/fields/admin";
import { actionKey, pageActions, type PageAction } from "@/lib/page-actions";
import type { SidebarGrants } from "@/lib/sidebar-grants";
import { sectionPermission, sidebarModules } from "@/lib/sidebar-menu";
import { MenuGroupTabs } from "../dashboard/menu-group-tabs";
import styles from "./role-module-permissions.module.css";

const dashboardKeys = Object.keys(dashboardPermissions);
const moduleKey = (key: string) => dashboardKeys.includes(key) ? "dashboard.view" : key;
const names = new Map(sidebarModules.filter(item => !item.href.endsWith("/master-setting"))
  .map(item => [sectionPermission(item.href), item] as const));
const captions = {
  create: ["Create", "ထည့်ရန်"], edit: ["Edit", "ပြင်ရန်"], delete: ["Delete", "ဖျက်ရန်"],
  approve: ["Approve", "အတည်ပြုရန်"], reject: ["Reject", "ပယ်ချရန်"], export: ["Export", "ထုတ်ယူရန်"],
};
type Catalog = { pages: Record<string, { label: string; permission?: string; actions: PageAction[] }>; rules: SidebarGrants };
type Changes = Record<string, boolean>;
type Props = { role: string; value: string[]; hidden?: string[]; changes?: Changes;
  onChange?: (value: string[]) => void; onActions?: (changes: Changes) => void };

function Toggle({ label, checked, change }: { label: string; checked: boolean; change?: (enabled: boolean) => void }) {
  return <Switch size="md" color="teal" aria-label={label} checked={checked} disabled={!change}
    onChange={event => change?.(event.currentTarget.checked)}
    thumbIcon={checked ? <IconCheck size={12} aria-hidden /> : <IconX size={12} aria-hidden />} />;
}

export function RoleModulePermissions({ role, value, hidden = [], changes = {}, onChange, onActions }: Props) {
  const mm = useTranslation().lang === "mm";
  const [filter, setFilter] = useState(moduleKey(value[0] || "property"));
  const [name] = useDebouncedValue(role.trim(), 200);
  const catalog = useQuery({ queryKey: ["roles", "actions", name], queryFn: () =>
    api<Catalog>("/api/role-sidebar/actions?role=" + encodeURIComponent(name)) });
  const pages = Object.entries(catalog.data?.pages ?? {}).sort(([, a], [, b]) => a.label.localeCompare(b.label));
  const modules = [...new Set([...PERMISSIONS, ...value, ...pages.map(([, page]) => page.permission ?? "")].map(moduleKey))];
  function moduleLabel(key: string) {
    const item = names.get(key);
    if (item) return mm ? item.mm : item.en;
    if (key === "parking") return mm ? "ယာဉ်ရပ်နားရန်နေရာ" : "Parking";
    return key || (mm ? "အခြားစာမျက်နှာများ" : "Other pages");
  }
  function changeAction(key: string, enabled: boolean) {
    const next = { ...changes };
    if (enabled === !hidden.includes(key)) delete next[key];
    else next[key] = enabled;
    onActions?.(next);
  }
  const title = mm ? "ခွင့်ပြုချက်များ" : "Permissions";
  const groups = modules.map(key => ({ id: "module:" + key, label: moduleLabel(key) }));
  const key = modules.includes(filter) ? filter : modules[0];
  const selected = "module:" + key;
  const selectModule = (id: string) => setFilter(id.slice("module:".length));
  return <section aria-label={title} className={styles.panel}>
    <div className={styles.toolbar}><strong>{title}</strong></div>
    <Tabs value={selected} color="apex" onChange={id => id && selectModule(id)}>
      <MenuGroupTabs groups={groups} selected={selected} onSelect={selectModule} mm={mm} />
      <Tabs.Panel value={selected} pt="sm">
        {catalog.isLoading && <p role="status">{mm ? "ရယူနေသည်…" : "Loading permissions…"}</p>}
        {catalog.isError && <p role="alert">{catalog.error.message} <Button variant="subtle" onClick={() => catalog.refetch()}>{mm ? "ပြန်ကြိုးစားရန်" : "Retry"}</Button></p>}
        {key === "dashboard.view" ? <div className={styles.dashboardPermissions}>
          <p>{mm ? "Reports နှင့် Management Dashboard ကိုဖွင့်ပြီး ကြည့်ခွင့်ပေးမည့် အုပ်စုများကို ရွေးပါ။" :
            "Enable Reports and Management Dashboard, then select which dashboard groups this role can view."}</p>
          {["reports", ...dashboardKeys].map(permission => {
            const label = permission === "reports" ? moduleLabel(permission)
              : dashboardPermissions[permission as keyof typeof dashboardPermissions][mm ? 1 : 0];
            return <div key={permission}>
              {label}
              <Toggle label={label} checked={value.includes(permission)}
                change={onChange && (enabled => onChange(enabled ? [...value, permission] : value.filter(item => item !== permission)))} />
            </div>;
          })}
        </div> : <table className={styles.matrix}><thead><tr><th scope="col">{mm ? "စာမျက်နှာ" : "Page"}</th>
          {pageActions.map(action => <th key={action} scope="col">{captions[action][mm ? 1 : 0]}</th>)}
        </tr></thead>
          <tbody key={key}><tr className={styles.group}><th scope="rowgroup" colSpan={7}>
            <div><span>{moduleLabel(key)}</span>{key && <Toggle label={moduleLabel(key)} checked={value.includes(key)}
              change={onChange && (enabled => onChange(enabled ? [...value, key] : value.filter(item => item !== key)))} />}</div>
          </th></tr>
          {pages.filter(([, page]) => (page.permission ?? "") === key).map(([resource, page]) =>
            <tr key={resource} className={styles.page}><th scope="row">{page.label}</th>
              {pageActions.map(action => {
                const cell = actionKey(resource, action);
                const rule = catalog.data?.rules[cell];
                const available = rule?.requires.every(permission => value.includes(permission));
                const caption = captions[action][mm ? 1 : 0];
                return <td key={action} data-applicable={!!rule}>
                  {rule && <div className={styles.cell}><span>{caption}</span>
                    <Toggle label={page.label + " · " + caption} checked={!!available && (changes[cell] ?? !hidden.includes(cell))}
                      change={available && onActions && role.trim() === name ? enabled => changeAction(cell, enabled) : undefined} /></div>}
                </td>;
              })}
            </tr>)}
          </tbody>
        </table>}
      </Tabs.Panel>
    </Tabs>
  </section>;
}
