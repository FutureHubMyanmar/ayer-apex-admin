"use client";

import { useState } from "react";
import { Alert, Button, Group, Loader, Paper, Select, Switch, Tabs, Text } from "@mantine/core";
import { IconCheck, IconX } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import { PERMISSIONS } from "@/lib/client/fields/admin";
import { menuPages, sectionKey, sectionPermission, sidebarModules } from "@/lib/sidebar-menu";
import { actionKey, pageActions, pageResource, type PageAction } from "@/lib/page-actions";
import { sidebarCell, sidebarDraft, type SidebarGrants } from "@/lib/sidebar-grants";
import { useTranslation } from "@/hooks/useTranslation";
import tableStyles from "../crud/role-module-permissions.module.css";
import { MenuGroupTabs } from "./menu-group-tabs";
import styles from "./sidebar-permission-matrix.module.css";

type RoleColumn = { id: string; name: string; hidden: string[]; permissions: string[]; rules: SidebarGrants };
type Matrix = { pages: Record<string, { label: string; permission?: string; actions: PageAction[] }>; roles: RoleColumn[]; canEdit: boolean; integrations: boolean };
type Changes = Record<string, Record<string, boolean>>;
const catalogSession = { expires: "", user: { id: "", role: "Super Admin", active: true, permissions: PERMISSIONS } };
const queryKey = ["roles", "sidebar-matrix"];

export function SidebarPermissionMatrix() {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const cache = useQueryClient();
  const router = useRouter();
  const [roleId, setRoleId] = useState<string | null>(null);
  const [section, setSection] = useState(sidebarModules[0].href);

  const [edits, setEdits] = useState<Changes>({});
  const matrix = useQuery({ queryKey, queryFn: () => api<Matrix>("/api/role-sidebar") });
  const save = useMutation({
    mutationFn: () => api("/api/role-sidebar", { method: "PATCH", json: Object.entries(edits).map(([roleId, changes]) => ({ roleId, changes })) }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["roles"] });
      setEdits({});
      router.refresh();
    },
  });
  if (matrix.isLoading) return <Loader aria-label={mm ? "ရယူနေသည်" : "Loading roles"} />;
  if (!matrix.data || matrix.error) return <Alert color="red">{matrix.error?.message} <Button variant="subtle" onClick={() => matrix.refetch()}>{mm ? "ပြန်ကြိုးစားရန်" : "Retry"}</Button></Alert>;
  const { roles, integrations, canEdit } = matrix.data;
  const dirty = Object.keys(edits).length > 0;
  const drafts = new Map(roles.map(role => [role.id, sidebarDraft(role, role.rules, edits[role.id] ?? {})]));
  function checked(role: RoleColumn, cell: string, draft: ReturnType<typeof sidebarDraft>) {
    const rule = role.rules[cell];
    return !!rule && rule.requires.every(permission => draft.permissions.has(permission)) &&
      !draft.hidden.has(rule.key) && !(rule.parent && draft.hidden.has(rule.parent));
  }
  function toggle(role: RoleColumn, cell: string, value: boolean) {
    save.reset();
    setEdits(previous => {
      const next = { ...previous };
      const changes = { ...next[role.id] };
      delete changes[cell];
      if (checked(role, cell, sidebarDraft(role, role.rules, changes)) !== value) changes[cell] = value;
      if (Object.keys(changes).length) next[role.id] = changes;
      else delete next[role.id];
      return next;
    });
  }
  const grants = roles.flatMap(role => {
    const added = [...drafts.get(role.id)!.permissions].filter(permission => !role.permissions.includes(permission));
    return added.length ? [role.name + " · " + added.join(", ")] : [];
  });
  const actionLabels = { create: mm ? "အသစ်ထည့်ရန်" : "Create", edit: mm ? "ပြင်ရန်" : "Edit",
    delete: mm ? "ဖျက်ရန်" : "Delete", approve: mm ? "အတည်ပြုရန်" : "Approve",
    reject: mm ? "ပယ်ချရန်" : "Reject", export: mm ? "ထုတ်ယူရန်" : "Export" };
  const role = roles.find(item => item.id === roleId) ?? roles[0];
  if (!role) return <Paper withBorder p="md">{mm ? "Role အသစ်တစ်ခု အရင်ထည့်ပါ။" : "Create a role to set its permissions."}</Paper>;
  type PermissionRow = { label: string; menu?: string; resource?: string };
  const groups = sidebarModules.map(module => ({
    id: module.href, label: mm ? module.mm : module.en, parent: sectionKey(module.href),
    rows: menuPages(module.href, catalogSession, integrations).map((page): PermissionRow => ({
      label: mm ? page.mm : page.en, menu: page.href, resource: pageResource(page.href),
    })),
  }));
  const linked = new Set(groups.flatMap(group => group.rows.map(row => row.resource)));
  for (const [resource, page] of Object.entries(matrix.data.pages).sort(([, a], [, b]) => a.label.localeCompare(b.label))) {
    if (linked.has(resource)) continue;
    let group = groups.find(item => (page.permission !== "settings" || item.id === "/dashboard/overview/settings") && sectionPermission(item.id) === page.permission);
    if (!group) {
      const id = "additional:" + (page.permission ?? "other");
      group = groups.find(item => item.id === id);
      if (!group) {
        const label = page.permission === "parking" ? (mm ? "ယာဉ်ရပ်နားရန်နေရာ" : "Parking") :
          page.permission ?? (mm ? "အခြားစာမျက်နှာများ" : "Other pages");
        group = { id, label, parent: "", rows: [] };
        groups.push(group);
      }
    }
    group.rows.push({ label: page.label, resource });
  }
  const menuLabel = mm ? "မီနူးပြရန်" : "Show menu";
  const group = groups.find(item => item.id === section) ?? groups[0];
  function control(cell: string, label: string, parent?: string) {
    if (!Object.hasOwn(role.rules, cell)) return null;
    const enabled = checked(role, cell, drafts.get(role.id)!);
    return <Switch size="md" color="teal" aria-label={role.name + " · " + label} checked={enabled}
      disabled={!canEdit || save.isPending || (!!parent && edits[role.id]?.[parent] === false)}
      onChange={event => toggle(role, cell, event.currentTarget.checked)}
      thumbIcon={enabled ? <IconCheck size={12} aria-hidden /> : <IconX size={12} aria-hidden />} />;
  }
  const count = Object.values(edits).reduce((total, changes) => total + Object.keys(changes).length, 0);
  return <Paper withBorder radius="md" p="lg" className={styles.panel}>
      <Select className={styles.role} searchable allowDeselect={false} label={mm ? "Role ရွေးရန်" : "Role"} value={role.id}
        onChange={setRoleId} data={roles.map(item => ({ value: item.id, label: item.name }))} />
    <Text size="sm" c="dimmed">{mm ? "မီနူးဖွင့်ရင် လိုအပ်တဲ့ module ကို အသုံးပြုခွင့်ပေးပါတယ်။ ပိတ်ရင် sidebar မှာ ဖျောက်ထားပါတယ်။" : "Showing a menu grants its required access. Hiding it only removes it from the sidebar."}</Text>
    <Tabs color="apex" value={group.id} onChange={value => value && setSection(value)}>
      <MenuGroupTabs groups={groups} selected={group.id} onSelect={setSection} mm={mm} />
      <Tabs.Panel value={group.id} pt="sm">
    <table className={tableStyles.matrix} aria-label={role.name + " · " + group.label}><thead><tr>
      <th scope="col">{mm ? "စာမျက်နှာ" : "Page"}</th><th scope="col">{menuLabel}</th>
      {pageActions.map(action => <th key={action} scope="col">{actionLabels[action]}</th>)}
    </tr></thead>
      <tbody><tr className={styles.sectionRow}>
        <th scope="rowgroup">{group.label}</th>
        <td>{group.parent && Object.hasOwn(role.rules, group.parent) && <div className={tableStyles.cell}>
          <span>{menuLabel}</span>{control(group.parent, group.label + " · " + menuLabel)}
        </div>}</td>
        <td colSpan={pageActions.length} aria-hidden="true" />
      </tr>
      {group.rows.map(row => {
        const cells = [{ label: menuLabel, cell: row.menu && sidebarCell(row.menu, group.parent), parent: group.parent },
          ...pageActions.map(action => ({ label: actionLabels[action], cell: row.resource && actionKey(row.resource, action), parent: undefined }))];
        return <tr key={row.menu ?? row.resource} className={tableStyles.page}><th scope="row">{row.label}</th>
          {cells.map(({ label, cell, parent }) => {
            const input = cell && control(cell, row.label + " · " + label, parent);
            return <td key={label} data-applicable={!!input}>{input && <div className={tableStyles.cell}><span>{label}</span>{input}</div>}</td>;
          })}
        </tr>;
      })}</tbody></table>
      </Tabs.Panel>
    </Tabs>
    {grants.length > 0 && <Alert color="blue" title={mm ? "သိမ်းလိုက်ရင် ပေးမယ့် module permissions" : "Module access granted on save"}>
      {grants.map(line => <Text key={line} size="sm">{line}</Text>)}
    </Alert>}
    {save.error && <Alert color="red">{save.error.message}</Alert>}
    {save.isSuccess && !dirty && <Text role="status" size="sm" c="teal">{mm ? "သိမ်းဆည်းပြီးပါပြီ။" : "Permissions saved."}</Text>}
    {dirty && canEdit && <Group justify="space-between" className={styles.footer}>
      <Text size="sm" role="status">{mm ? `မသိမ်းရသေးသော ပြောင်းလဲမှု ${count} ခု` : `${count} unsaved change${count === 1 ? "" : "s"}`}</Text>
      <Group gap="xs">
        <Button variant="default" disabled={save.isPending} onClick={() => { setEdits({}); save.reset(); }}>{mm ? "အားလုံးပယ်ဖျက်ရန်" : "Discard changes"}</Button>
        <Button color="apex" loading={save.isPending} onClick={() => save.mutate()}>{mm ? "အားလုံးသိမ်းရန်" : "Save changes"}</Button>
      </Group>
    </Group>}
  </Paper>;
}
