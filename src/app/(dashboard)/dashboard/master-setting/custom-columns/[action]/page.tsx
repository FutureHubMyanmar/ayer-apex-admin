"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useRouter, useSearchParams } from "next/navigation";
import { use, useState } from "react";
import { Button, Group, Select, SimpleGrid, Stack, Text, TextInput, Title } from "@mantine/core";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { notifications } from "@mantine/notifications";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { SectionCard } from "@/components/ui/section-card";
import { columnEndpoint, useColumnCatalog } from "@/components/settings/custom-column-picker";
import { columnTypes, type CustomColumn } from "@/lib/custom-columns";
import { api } from "@/lib/client/api";

const list = "/dashboard/master-setting/custom-columns";
const blank: CustomColumn = { name: "", field: "", type: "text" };

export default function ColumnPage(props: { params: Promise<{ action: string }> }) {
  const params = use(props.params);
  const catalog = useColumnCatalog();
  const field = useSearchParams().get("field");
  const action = params.action;
  if (!["create", "edit"].includes(action)) return <p role="alert">Unknown column action.</p>;
  const column = catalog.data?.find(item => item.field === field);
  if (action !== "create" && !column) return catalog.isLoading ? <p role="status">Loading…</p> : <RecordLoadPanel label="Custom Column" list={list} error={catalog.error} retry={() => void catalog.refetch()} />;
  return <ColumnForm key={action + field} action={action} column={column} />;
}

function ColumnForm({ action, column }: { action: string; column?: CustomColumn }) {
  const router = useRouter();
  const client = useQueryClient();
  const [original] = useState(column);
  const [draft, setDraft] = useState(original ?? blank);
  const editing = action === "edit";
  const title = editing ? "Edit Custom Column" : "Add Custom Column";
  const save = useMutation({
    mutationFn: () => editing ? api(columnEndpoint, { method: "PATCH", json: { previous: original, column: draft } })
      : api(columnEndpoint, { method: "POST", json: draft }),
    onSuccess: async () => {
      notifications.show({ color: "green", message: editing ? "Custom column updated" : "Custom column created" });
      await client.invalidateQueries();
      router.push(list);
    },
  });
  const pending = save.isPending;
  return <Stack gap="xl" p="md">
    <VisitorBreadcrumb items={[{ label: "Custom Columns", href: list }, { label: title }]} />
    <Title order={2}>{title}</Title>
    <SectionCard title="Custom Column Information">
      <form onSubmit={event => { event.preventDefault(); if (!pending) save.mutate(); }}>
        <Stack>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput data-autofocus required disabled={pending} label="Name" value={draft.name} maxLength={100} placeholder="Vehicle number"
              onChange={e => setDraft({ ...draft, name: e.currentTarget.value })} />
            <TextInput required disabled={pending} label="Field key" value={draft.field} pattern="[a-z][a-z0-9_]{0,63}" maxLength={64}
              placeholder="vehicle_number" inputWrapperOrder={["label", "input", "description", "error"]}
              description="Start with a lowercase letter. Use letters, digits or underscores."
              onChange={e => setDraft({ ...draft, field: e.currentTarget.value })} />
            <Select required disabled={pending} allowDeselect={false} label="Type" data={[...columnTypes]} value={draft.type}
              onChange={v => v && setDraft({ ...draft, type: v as CustomColumn["type"] })} />
          </SimpleGrid>
          {save.error && <Text role="alert" c="red">{save.error.message}</Text>}
          <Group justify="flex-end">
            <Button variant="default" disabled={pending} onClick={() => router.push(list)}>Cancel</Button>
            <Button type="submit" data-page-action={editing ? "edit" : "create"} loading={save.isPending}>{editing ? "Save changes" : "Create column"}</Button>
          </Group>
        </Stack>
      </form>
    </SectionCard>
  </Stack>;
}
