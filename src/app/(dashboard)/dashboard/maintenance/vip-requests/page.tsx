"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionIcon, Alert, Anchor, Badge, Group, Image, Pagination, Select, SimpleGrid, Stack, Table, Text, TextInput, Title } from "@mantine/core";
import { IconBell, IconEye, IconSearch } from "@tabler/icons-react";
import { useResourceList } from "@/lib/client/use-resource";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";

export default function VipRequestsPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const { data, rows, isLoading, isError } = useResourceList("maintenance-requests", { category: "VIP-Visitor" });
  const seen = useRef<Set<string> | null>(null);
  const [arrivals, setArrivals] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    if (!data) return;
    const previous = seen.current;
    if (previous) {
      const added = data.filter((row) => !previous.has(row.id))
        .map((row) => ({ id: row.id, label: row.code || row.id }));
      if (added.length) setArrivals((current) => [...added, ...current]);
    }
    seen.current = new Set(data.map((row) => row.id));
  }, [data]);
  const query = search.trim().toLowerCase();
  const unitLabel = (unit: unknown) => typeof unit === "string" && unit.trim() && unit !== "-" ? unit : "Condo";
  const filtered = rows.filter((row) => [row.code, unitLabel(row.unit), row.assignedStaff, row.status, row.description]
    .some((value) => String(value ?? "").toLowerCase().includes(query)) && (!priority || row.priority === priority) && (!status || row.status === status));
  const pageSize = 5;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <Stack gap="xl">
      <Group justify="space-between">
        <Stack gap={0}>
          <Title order={2}>VIP Requests</Title>
          <Text c="dimmed" size="sm">Track VIP visitor requests and their assignments.</Text>
        </Stack>
      </Group>
      {arrivals.length > 0 && (
        <Alert title={arrivals.length === 1 ? "New VIP request" : "New VIP requests"} color="orange"
          icon={<IconBell size={20} />} withCloseButton closeButtonLabel="Dismiss new VIP request alert"
          onClose={() => setArrivals([])}>
          <Group gap="sm">
            {arrivals.map(({ id, label }) => (
              <Anchor key={id} component={Link} href={`/dashboard/maintenance/vip-requests/${id}`}>{label}</Anchor>
            ))}
          </Group>
        </Alert>
      )}
      <ResourceListPanel title="VIP Request List" search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl" onReset={() => { setSearch(""); setPriority(null); setStatus(null); setPage(1); }}>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <TextInput label="Search Request" placeholder="Search requests" leftSection={<IconSearch size={16} />} value={search} onChange={(event) => { setSearch(event.currentTarget.value); setPage(1); }} />
            <Select label="Priority" placeholder="Select Priority" data={["High", "Medium", "Low"]} clearable value={priority} onChange={(value) => { setPriority(value); setPage(1); }} />
            <Select label="Status" placeholder="Select Status" data={["Pending", "In Progress", "Completed", "Cancelled"]} clearable value={status} onChange={(value) => { setStatus(value); setPage(1); }} />
          </SimpleGrid>
        </ListFilterPanel>
        {isError ? <Text c="red">Unable to load VIP requests.</Text> : (
          <Table.ScrollContainer minWidth={800}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead bg="#b0163f"><Table.Tr>
                <Table.Th c="white">No.</Table.Th><Table.Th c="white">Image</Table.Th><Table.Th c="white">Request ID</Table.Th><Table.Th c="white">Unit</Table.Th>
                <Table.Th c="white">Description</Table.Th><Table.Th c="white">Assigned Staff</Table.Th>
                <Table.Th c="white">Priority</Table.Th><Table.Th c="white">Status</Table.Th>
                <Table.Th c="white" aria-sort="descending">Date ↓</Table.Th><Table.Th data-actions-column c="white" ta="right">Actions</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {pageRows.map((row, index) => <Table.Tr key={row.id} style={{ cursor: "pointer" }}
                  onClick={(event) => {
                    if (!(event.target as Element).closest("a")) router.push(`/dashboard/maintenance/vip-requests/${row.id}`);
                  }}>
                  <Table.Td>{(page - 1) * pageSize + index + 1}</Table.Td><Table.Td><Image src={`/api/vip-requests/${row.id}/image`} alt="VIP visitor" w={56} h={56} fit="cover" fallbackSrc="/ayar-apex-icon.svg" /></Table.Td><Table.Td>{row.code}</Table.Td><Table.Td>{unitLabel(row.unit)}</Table.Td>
                  <Table.Td>{row.description}</Table.Td><Table.Td>{row.assignedStaff}</Table.Td>
                  <Table.Td><Badge variant="light" color={row.priority === "High" || row.priority === "Urgent" ? "red" : "blue"}>{row.priority}</Badge></Table.Td>
                  <Table.Td><Badge variant="dot" color={row.status === "Completed" ? "green" : row.status === "In Progress" ? "blue" : "yellow"}>{row.status}</Badge></Table.Td>
                  <Table.Td>{row.requestDateTime}</Table.Td>
                  <Table.Td><Group justify="flex-end"><ActionIcon component={Link} href={`/dashboard/maintenance/vip-requests/${row.id}`} variant="subtle" color="gray" aria-label={`View ${row.code}`}><IconEye size={16} /></ActionIcon></Group></Table.Td>
                </Table.Tr>)}
                {!filtered.length && <Table.Tr><Table.Td colSpan={10}><Text ta="center" c="dimmed">{isLoading ? "Loading VIP requests…" : "No VIP requests found."}</Text></Table.Td></Table.Tr>}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">Showing {filtered.length ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filtered.length)} of {filtered.length} entries</Text>
          <Pagination total={Math.max(1, Math.ceil(filtered.length / pageSize))} value={page} onChange={setPage} color="#b0163f" />
        </Group>
      </ResourceListPanel>
    </Stack>
  );
}
