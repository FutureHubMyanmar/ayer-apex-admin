"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionIcon, Badge, Group, Image, Pagination, SimpleGrid, Stack, Table, Text, TextInput, Title } from "@mantine/core";
import { IconEye, IconSearch } from "@tabler/icons-react";
import { useResourceList } from "@/lib/client/use-resource";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";

const statusColors: Record<string, string> = {
  Pending: "orange",
  "In Progress": "blue",
  Completed: "green",
  Cancelled: "gray",
};

export default function VipVisitorPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const { rows, isLoading, isError } = useResourceList("maintenance-requests", { category: "VIP-Visitor" });
  const query = search.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    const date = String(row.requestDateTime ?? "").slice(0, 10);
    return [row.code, row.visitorName, row.host ?? "-", row.destination, row.assignedStaff, row.status, row.description]
      .some((value) => String(value ?? "").toLowerCase().includes(query)) &&
      (!(fromDate || toDate) || (/^\d{4}-\d{2}-\d{2}$/.test(date) &&
        (!fromDate || date >= fromDate) && date <= (toDate || fromDate)));
  });
  const pageSize = 5;
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <Stack gap="xl">
      <Group justify="space-between">
        <Stack gap={0}>
          <Title order={2}>VIP Visitor</Title>
          <Text c="dimmed" size="sm">Track Face and LPR arrivals and staff assignments.</Text>
        </Stack>
      </Group>
      <ResourceListPanel title="VIP Visitor List" search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl" onReset={() => { setSearch(""); setFromDate(""); setToDate(""); setPage(1); }}>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <TextInput label="Search" placeholder="Visitor ID, name, or location" leftSection={<IconSearch size={16} />} value={search} onChange={(event) => { setSearch(event.currentTarget.value); setPage(1); }} />
            <TextInput type="date" label="From Date" value={fromDate} max={toDate || undefined} onClick={(event) => event.currentTarget.showPicker?.()} onChange={(event) => { setFromDate(event.currentTarget.value); setPage(1); }} />
            <TextInput type="date" label="To Date" value={toDate} min={fromDate || undefined} onClick={(event) => event.currentTarget.showPicker?.()} onChange={(event) => { setToDate(event.currentTarget.value); setPage(1); }} />
          </SimpleGrid>
        </ListFilterPanel>
        {isError ? <Text c="red">Unable to load VIP requests.</Text> : (
          <Table.ScrollContainer minWidth={800}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead bg="#b0163f"><Table.Tr>
                <Table.Th c="white">No.</Table.Th><Table.Th c="white">Image</Table.Th><Table.Th c="white">Visitor ID</Table.Th>
                <Table.Th c="white">Name</Table.Th>
                <Table.Th c="white">Location</Table.Th>
                <Table.Th c="white">Description</Table.Th>
                <Table.Th c="white">Status</Table.Th>
                <Table.Th c="white" aria-sort="descending">Date ↓</Table.Th><Table.Th data-actions-column c="white" ta="right" aria-label="Actions"></Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {pageRows.map((row, index) => <Table.Tr key={row.id} style={{ cursor: "pointer" }}
                  onClick={(event) => {
                    if (!(event.target as Element).closest("a")) router.push(`/dashboard/visitors/vip-visitor/${row.id}`);
                  }}>
                  <Table.Td>{(page - 1) * pageSize + index + 1}</Table.Td><Table.Td><Image src={`/api/vip-requests/${row.id}/image`} alt="VIP visitor" w={56} h={56} fit="cover" fallbackSrc="/ayar-apex-icon.svg" /></Table.Td><Table.Td>{row.code}</Table.Td>
                  <Table.Td>{row.visitorName || "–"}</Table.Td>
                  <Table.Td>{row.destination || "-"}</Table.Td>
                  <Table.Td>{row.description}</Table.Td>
                  <Table.Td>
                    <Badge variant="light" color={statusColors[row.status] ?? "gray"} tt="none">
                      {row.status || "Unknown"}
                    </Badge>
                  </Table.Td>
                  <Table.Td>{row.requestDateTime}</Table.Td>
                  <Table.Td><Group justify="flex-end"><ActionIcon component={Link} href={`/dashboard/visitors/vip-visitor/${row.id}`} variant="subtle" color="gray" aria-label={`View ${row.code}`}><IconEye size={16} /></ActionIcon></Group></Table.Td>
                </Table.Tr>)}
                {!filtered.length && <Table.Tr><Table.Td colSpan={9}><Text ta="center" c="dimmed">{isLoading ? "Loading VIP requests…" : "No VIP requests found."}</Text></Table.Td></Table.Tr>}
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
