"use client";

import { useState } from "react";
import { ActionIcon, Button, Group, Stack, Table, Text, Title } from "@mantine/core";
import { IconEdit, IconPlus } from "@tabler/icons-react";
import { useCrud } from "@/components/crud/use-crud";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";

export default function VipIdentitiesPage() {
  const crud = useCrud("vip-identities");
  const [search, setSearch] = useState("");
  const rows = crud.rows.filter(row => [row.displayName, row.identifier, row.type]
    .some(value => value.toLowerCase().includes(search.trim().toLowerCase())));

  return <Stack>
    {crud.modal}
    <Group justify="space-between">
      <Title order={2}>VIP identities</Title>
      <Button color="#b0163f" leftSection={<IconPlus size={16} aria-hidden="true" />} onClick={() => crud.openCreate()}>Create VIP identity</Button>
    </Group>
    <ResourceListPanel title="Recognition identities" search={search} onSearchChange={setSearch} showFilters={false}>
      {crud.error ? <Text>Unable to load VIP identities.</Text> : <Table.ScrollContainer minWidth={640}>
        <Table>
          <Table.Thead><Table.Tr>
            {["Display name", "Type", "Identifier", "Status", "Requests", "Actions"].map(label => <Table.Th key={label}>{label}</Table.Th>)}
          </Table.Tr></Table.Thead>
          <Table.Tbody>{rows.map(row => <Table.Tr key={row.id}>
            <Table.Td>{row.displayName}</Table.Td><Table.Td>{row.type}</Table.Td><Table.Td>{row.identifier}</Table.Td>
            <Table.Td>{row.active ? "Active" : "Inactive"}</Table.Td><Table.Td>{row.count}</Table.Td>
            <Table.Td>
              <ActionIcon variant="light" aria-label={`Edit ${row.displayName}`} title={`Edit ${row.displayName}`} onClick={() => crud.openEdit(row)}>
                <IconEdit size={16} aria-hidden="true" />
              </ActionIcon>
            </Table.Td>
          </Table.Tr>)}
          {!rows.length && <Table.Tr><Table.Td colSpan={6}>{crud.isLoading ? "Loading…" : "No VIP identities found."}</Table.Td></Table.Tr>}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>}
    </ResourceListPanel>
  </Stack>;
}
