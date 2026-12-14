"use client";

import { useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Group, Select, Stack, Text, TextInput } from "@mantine/core";
import { api } from "@/lib/client/api";
import type { MatterHubView } from "@/lib/aquara-contracts";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import styles from "@/components/visitor/visitor-pass-create.module.css";

type SetupData = { hubs: MatterHubView[]; units: { value: string; label: string }[] };

function HubForm({ hub, units }: { hub?: MatterHubView; units: SetupData["units"] }) {
  const router = useRouter();
  const client = useQueryClient();
  const [name, setName] = useState(hub?.name ?? "");
  const [unitId, setUnitId] = useState(hub?.condoUnitId ?? "");
  const save = useMutation({
    mutationFn: () => api(hub ? `/api/aquara/${encodeURIComponent(hub.id)}` : "/api/aquara", {
      method: hub ? "PATCH" : "POST", json: { name, condoUnitId: unitId || null },
    }),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ["matter"] }); router.push("/dashboard/aquara"); },
  });
  return <form onSubmit={(event: FormEvent) => { event.preventDefault(); save.mutate(); }}><Stack>
    {save.error && <Alert color="red">{save.error instanceof Error ? save.error.message : "Could not save the hub."}</Alert>}
    <Text size="sm" c="dimmed">Aqara Hub M3 · Matter</Text>
    <TextInput label="Hub Name" placeholder="Hub 1" maxLength={120} required value={name} onChange={(event) => setName(event.currentTarget.value)} />
    <Select label="Default Room" description="Used for new devices and to show this paired hub to residents of this room." data={[{ value: "", label: "Common area / unassigned" }, ...units]} value={unitId} allowDeselect={false} onChange={(value) => setUnitId(value ?? "")} />
    <Group justify="flex-end"><Button variant="default" onClick={() => router.push("/dashboard/aquara")}>Cancel</Button><Button type="submit" loading={save.isPending}>{hub ? "Save" : "Add Hub"}</Button></Group>
  </Stack></form>;
}

export function HubFormPage({ edit = false }: { edit?: boolean }) {
  const { id } = useParams<{ id?: string }>();
  const query = useQuery({ queryKey: ["matter", "hubs"], queryFn: () => api<SetupData>("/api/aquara") });
  const hub = query.data?.hubs.find((entry) => entry.id === id);
  const title = edit ? "Edit Hub" : "Add Hub";
  return <div className={styles.root}><div className={styles.workspace}>
    <section className={styles.heading}><VisitorBreadcrumb items={[{ label: "Aqara", href: "/dashboard/aquara" }, { label: title }]} /><h1>{title}</h1></section>
    {query.isLoading ? <p role="status">Loading…</p> : query.isError || !query.data || (edit && !hub) ?
      <Alert color="red">Could not load hub information. <Button variant="subtle" onClick={() => void query.refetch()}>Try again</Button></Alert> :
      <SectionCard title="Hub Information"><HubForm hub={hub} units={query.data.units} /></SectionCard>}
  </div></div>;
}
