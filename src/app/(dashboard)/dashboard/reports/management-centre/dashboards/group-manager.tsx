"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Group, MultiSelect, Paper, Stack, Text, TextInput, Title } from "@mantine/core";
import Link from "next/link";
import { api } from "@/lib/client/api";
import { IconUsersGroup } from "@tabler/icons-react";
import overview from "../overview.module.css";
import pageStyles from "./group-manager.module.css";
import { dashboardPath } from "@/lib/dashboard-builder/permissions";

type Item = { id: string; name: string };
type DashboardGroup = { id: string; name: string; dashboards: Item[]; roles?: string[]; users?: string[]; editable: boolean };
type Builtin = { id: string; name: string; configured: boolean; roles: string[]; users: string[] };
type Result = { groups: DashboardGroup[]; builtins?: Builtin[]; roles?: { name: string }[]; users?: (Item & { email: string })[]; ownDashboards?: Item[] };
type Draft = { id?: string; name: string; dashboards: string[]; roles: string[]; users: string[]; builtin?: boolean };
const empty = (): Draft => ({ name: "", dashboards: [], roles: [], users: [] });

export function GroupManager() {
  return <Button component={Link} href={dashboardPath + "/groups"} variant="default" leftSection={<IconUsersGroup size={17} />}>Manage groups</Button>;
}

export function GroupManagerPage({ userId }: { userId: string }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const client = useQueryClient();
  const data = useQuery({
    queryKey: ["dashboard-groups", userId], queryFn: () => api<Result>("/api/management-dashboards/groups"),
    retry: false,
  });
  const save = useMutation({
    mutationFn: ({ builtin, ...value }: Draft) => builtin
      ? api("/api/management-dashboards/groups/builtin", { method: "PUT", json: { id: value.id, roles: value.roles, users: value.users } })
      : api("/api/management-dashboards/groups", { method: "PUT", json: value }),
    onSuccess: () => { setDraft(null); void client.invalidateQueries({ queryKey: ["dashboard-groups"] }); },
  });
  const remove = useMutation({
    mutationFn: (id: string) => api("/api/management-dashboards/groups", { method: "DELETE", json: { id } }),
    onSuccess: () => { setDraft(null); void client.invalidateQueries({ queryKey: ["dashboard-groups"] }); },
  });
  return <Stack data-management-dashboard className={overview.page}>
    <Group justify="space-between" className={pageStyles.heading}>
      <div><Text size="xs" fw={600} c="dimmed">Management Center</Text><Title order={1}>Dashboard groups</Title>
        <Text size="sm" c="dimmed">Manage dashboard groups and their viewing access.</Text></div>
      <Group><Button component={Link} href={dashboardPath + "?browse=1"} variant="default">Back to dashboards</Button>
        {!draft && <Button className={overview.primary} onClick={() => setDraft(empty())}>Create group</Button>}</Group>
    </Group>
    <Paper className={pageStyles.panel}>
      <Stack>
        <Text size="sm" c="dimmed">Assign roles or individual users to view the dashboards in each group. Data permissions still apply.</Text>
        {data.error && <Alert color="red">Unable to load groups.</Alert>}
        {(save.error || remove.error) && <Alert color="red">{(save.error || remove.error)?.message}</Alert>}
        {!draft ? <>
          {data.isLoading && <Text c="dimmed">Loading groups…</Text>}
          {data.data?.builtins?.map(group => <Group className={pageStyles.row} key={group.id} justify="space-between">
            <div><Text fw={700}>{group.name}</Text><Text size="xs" c="dimmed">{group.configured ? "Assigned access" : "Existing access"}</Text></div>
            <Button variant="default" size="xs" onClick={() => setDraft({ id: group.id, name: group.name, builtin: true,
              dashboards: [], roles: group.roles, users: group.users })}>Assign access</Button>
          </Group>)}
          {data.data?.groups.filter(group => group.editable).map(group => <Group className={pageStyles.row} key={group.id} justify="space-between">
            <div><Text fw={700}>{group.name}</Text><Text size="xs" c="dimmed">{group.dashboards.length} dashboards</Text></div>
            <Button variant="default" size="xs" onClick={() => setDraft({ id: group.id, name: group.name,
              dashboards: group.dashboards.map(item => item.id), roles: group.roles ?? [], users: group.users ?? [] })}>Edit</Button>
          </Group>)}
        </> : <>
          <TextInput label="Group name" required disabled={draft.builtin} value={draft.name} onChange={event => setDraft({ ...draft, name: event.currentTarget.value })} />
          {draft.builtin && <Text size="sm" c="dimmed">Saving replaces existing access with the selected roles and users. Include your own role or user to keep access.</Text>}
          {!draft.builtin && <MultiSelect label="Dashboards" searchable data={(data.data?.ownDashboards ?? []).map(item => ({ value: item.id, label: item.name }))}
            value={draft.dashboards} onChange={dashboards => setDraft({ ...draft, dashboards })} />
          }
          <MultiSelect label="Roles" searchable data={(data.data?.roles ?? []).map(item => ({ value: item.name, label: item.name }))}
            value={draft.roles} onChange={roles => setDraft({ ...draft, roles })} />
          <MultiSelect label="Individual users" searchable data={(data.data?.users ?? []).map(item => ({ value: item.id, label: item.name + " · " + item.email }))}
            value={draft.users} onChange={users => setDraft({ ...draft, users })} />
          <Group justify="space-between">
            <div>{draft.id && !draft.builtin && <Button color="red" variant="subtle" loading={remove.isPending} onClick={() => {
              if (window.confirm("Delete this dashboard group?")) remove.mutate(draft.id!);
            }}>Delete group</Button>}</div>
            <Group><Button variant="default" onClick={() => setDraft(null)}>Cancel</Button>
              <Button className={overview.primary} disabled={!draft.name.trim()} loading={save.isPending} onClick={() => save.mutate(draft)}>Save group</Button></Group>
          </Group>
        </>}
      </Stack>
    </Paper>
  </Stack>;
}
