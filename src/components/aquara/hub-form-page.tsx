"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useState, type FormEvent } from "react";
import { setupUrl } from "./setup-url";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Checkbox, Group, Select, Stack, Text, TextInput, Title } from "@mantine/core";
import { api } from "@/lib/client/api";
import type { MatterHubView } from "@/lib/aquara-contracts";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import dashboard from "@/components/dashboard/menu-dashboard.module.css";

type SetupData = { hubs: MatterHubView[]; units: { value: string; label: string }[] };

function HubForm({ hub, units, returnUrl }: { returnUrl: string; hub?: MatterHubView; units: SetupData["units"] }) {
  const router = useRouter();
  const client = useQueryClient();
  const [name, setName] = useState(hub?.name ?? "");
  const [unitId, setUnitId] = useState(hub?.condoUnitId ?? "");
  const [assignUnassigned, setAssignUnassigned] = useState(false);
  const unassigned = hub?.devices.filter(device => !device.condoUnitId).length ?? 0;
  const save = useMutation({
    mutationFn: () => api<{ hub: MatterHubView }>(hub ? `/api/aquara/${encodeURIComponent(hub.id)}` : "/api/aquara", {
      method: hub ? "PATCH" : "POST", json: {
        name, condoUnitId: unitId || null,
        ...(unitId && unassigned && assignUnassigned ? { assignUnassigned: true } : {}),
      },
    }),
    onSuccess: async ({ hub: saved }) => {
      await client.invalidateQueries({ queryKey: ["matter"] });
      router.push(setupUrl(saved.id));
    },
  });
  return <form onSubmit={(event: FormEvent) => { event.preventDefault(); save.mutate(); }}><Stack>
    {save.error && <Alert color="red">{save.error instanceof Error ? save.error.message : "Could not save the hub."}</Alert>}
    <Text size="sm" c="dimmed">Aqara Hub M3 · Matter</Text>
    <TextInput label="Hub Name" placeholder="Hub 1" maxLength={120} required value={name} onChange={(event) => setName(event.currentTarget.value)} />
    <Select label="Default Room" description="New devices and scenes are assigned to this room. Existing room assignments stay unchanged." data={[{ value: "", label: "Common area / unassigned" }, ...units]} value={unitId} allowDeselect={false} onChange={(value) => {
      setUnitId(value ?? "");
      setAssignUnassigned(!!value);
    }} />
    {unitId && unassigned > 0 && <Checkbox
      label={`Assign all unassigned devices and scenes to this room (${unassigned})`}
      description="Residents of this room will be able to use enabled, available controls on mobile."
      checked={assignUnassigned} onChange={event => setAssignUnassigned(event.currentTarget.checked)}
    />}
    <Group justify="flex-end"><Button variant="default" onClick={() => router.push(returnUrl)}>Cancel</Button><Button data-page-action={hub ? "edit" : "create"} type="submit" loading={save.isPending}>{hub ? "Save" : "Add Hub"}</Button></Group>
  </Stack></form>;
}

export function HubFormPage({ edit = false }: { edit?: boolean }) {
  const { id } = useParams<{ id?: string }>();
  const params = useSearchParams();
  const returnUrl = setupUrl(id ?? params.get("hub"));
  const query = useQuery({ queryKey: ["matter", "hubs"], queryFn: () => api<SetupData>("/api/aquara") });
  const hub = query.data?.hubs.find((entry) => entry.id === id);
  const title = edit ? "Edit Hub" : "Add Hub";
  return <Stack gap="md" className={dashboard.page}>
    <VisitorBreadcrumb items={[{ label: "Aqara", href: returnUrl }, { label: title }]} />
    <Title order={1} size="h2">{title}</Title>
    {query.isLoading ? <p role="status">Loading…</p> : query.isError || !query.data || (edit && !hub) ?
      <RecordLoadPanel label="Hub" list={setupUrl(null)} error={query.error} retry={() => void query.refetch()} /> :
      <SectionCard title="Hub Information"><HubForm returnUrl={returnUrl} hub={hub} units={query.data.units} /></SectionCard>}
  </Stack>;
}
