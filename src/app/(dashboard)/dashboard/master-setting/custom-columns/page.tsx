"use client";

import { useState } from "react";
import { ActionIcon, Badge, Button, Group, Select, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconEdit, IconPlus, IconTrash } from "@tabler/icons-react";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ResponsiveDataTable } from "@/components/admin-ui/responsive-data-table";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { notifications } from "@mantine/notifications";
import { api } from "@/lib/client/api";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import Link from "next/link";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { columnEndpoint, useColumnCatalog } from "@/components/settings/custom-column-picker";
import { columnTypes, type CustomColumn } from "@/lib/custom-columns";

const list = "/dashboard/master-setting/custom-columns";

export default function CustomColumnsPage() {
  const [deleting, setDeleting] = useState<CustomColumn | null>(null);
  const client = useQueryClient();
  const remove = useMutation({
    mutationFn: (column: CustomColumn) => api(columnEndpoint, { method: "DELETE", json: column }),
    onSuccess: async () => {
      setDeleting(null);
      await client.invalidateQueries();
      notifications.show({ color: "green", message: "Custom column deleted" });
    },
  });
  const catalog = useColumnCatalog();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: keyof CustomColumn; direction: "asc" | "desc" }>({ key: "name", direction: "asc" });
  const rows = (catalog.data ?? []).filter(({ name, field, type }) =>
    (!typeFilter || type === typeFilter) && [name, field, type].some(value => value.toLowerCase().includes(query)))
    .sort((a, b) => a[sort.key].localeCompare(b[sort.key]) * (sort.direction === "asc" ? 1 : -1));
  return <Stack gap="xl" p="md">
    <VisitorBreadcrumb items={[{ label: "Master Settings", href: "/dashboard/overview/master-setting" }, { label: "Custom Columns" }]} />
    <Group justify="space-between">
      <Stack gap={4}><Title order={2}>Custom Columns</Title>
        <Text c="dimmed" size="sm">Manage fields shared across Master Settings.</Text></Stack>
      <Button color="apex" data-page-action="create" leftSection={<IconPlus size={16} />}
        component={Link} href={list + "/create"}>Add Custom Column</Button>
    </Group>
    <ResourceListPanel title="Custom Columns" search={search} onSearchChange={setSearch}
      filtersActive={!!typeFilter} exportSource={{ rows, rowId: row => (row as CustomColumn).field, columns: ["name", "field", "type"] }}>
      <ListFilterPanel onReset={() => { setSearch(""); setTypeFilter(null); }}>
        <Select label="Type" placeholder="All types" data={[...columnTypes]} clearable value={typeFilter} onChange={setTypeFilter} />
      </ListFilterPanel>
      {catalog.isError ? <Text role="alert">{catalog.error.message}</Text> :
        <ResponsiveDataTable label="Available columns" rows={rows} rowKey={column => column.field}
          fitContainer loading={catalog.isLoading} emptyInTable
          sort={sort} onSort={key => setSort({ key: key as keyof CustomColumn, direction: sort.key === key && sort.direction === "asc" ? "desc" : "asc" })}
          message={!catalog.isLoading && !rows.length ? (catalog.data?.length ? "No matching columns." : "No custom columns yet.") : undefined}
          columns={[
            { key: "name", sortKey: "name", label: "Name", render: column => <Text size="sm" fw={700}>{column.name}</Text> },
            { key: "field", sortKey: "field", label: "Field key", render: column => <Text size="sm" c="dimmed">{column.field}</Text> },
            { key: "type", sortKey: "type", label: "Type", render: column => <Badge variant="light" color="blue">{column.type}</Badge> },
            { key: "actions", label: "Actions", render: column => <Group gap={8} wrap="nowrap">
              <ActionIcon size="sm" variant="light" color="orange" aria-label={`Edit ${column.name}`} title="Edit"
                data-page-action="edit" component={Link} href={list + "/edit?field=" + encodeURIComponent(column.field)}><IconEdit size={16} /></ActionIcon>
              <ActionIcon size="sm" variant="light" color="red" aria-label={`Delete ${column.name}`} title="Delete"
                data-page-action="delete" onClick={() => { remove.reset(); setDeleting(column); }}><IconTrash size={16} /></ActionIcon>
            </Group> },
          ]} />}
    </ResourceListPanel>
    <ConfirmDeleteModal opened={!!deleting} onClose={() => { if (!remove.isPending) setDeleting(null); }}
      onConfirm={() => deleting && remove.mutate(deleting)} title="Delete custom column" recordName={deleting?.name} recordCode={deleting?.field}
      message="Remove this column from Custom Columns and Master Settings?" warning="Previously saved values will stay in record history."
      confirmLabel="Delete column" cancelLabel="Cancel" closeLabel="Close" loading={remove.isPending}>
      {remove.error && <Text role="alert" c="red">{remove.error.message}</Text>}
    </ConfirmDeleteModal>
  </Stack>;
}
