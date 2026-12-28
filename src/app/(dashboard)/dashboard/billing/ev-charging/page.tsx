"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ActionIcon, Box, Button, Group, Pagination, Paper, Select, SimpleGrid, Stack, Table, Text, Title, UnstyledButton } from "@mantine/core";
import { IconChevronDown, IconChevronUp, IconEdit, IconEye, IconPlus, IconSelector } from "@tabler/icons-react";
import Link from "next/link";
import { api } from "@/lib/client/api";

type RecordRow = { id: string; chargingNo: string; resident: boolean; vehicleNo: string; chargerNo: string; energy: number; amount: number; status: string };
type ListResponse = { records: RecordRow[]; total: number; pageSize: number };
type Metadata = { counts: { all: number; resident: number; visitor: number }; vehicles: string[]; chargers: string[] };
const emptyRows: RecordRow[] = [];
type Key = keyof RecordRow;
const columns: { key: Key; label: string }[] = [
  { key: "chargingNo", label: "Charging No." }, { key: "resident", label: "Resident" },
  { key: "vehicleNo", label: "Vehicle No." }, { key: "chargerNo", label: "Charger No." },
  { key: "energy", label: "Energy Used (kWh)" }, { key: "amount", label: "Amount" },
];

export default function EvChargingBillsPage() {
  const [tab, setTab] = useState<string | null>("All");
  const [resident, setResident] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<string | null>(null);
  const [charger, setCharger] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [sort, setSort] = useState<{ key: Key; direction: "asc" | "desc" } | null>(null);
  const params = new URLSearchParams({ page: String(page) });
  if (dateRange.startDate) params.set("startDate", dateRange.startDate);
  if (dateRange.endDate) params.set("endDate", dateRange.endDate);
  if (tab && tab !== "All") params.set("tab", tab);
  if (resident) params.set("resident", resident);
  if (vehicle) params.set("vehicle", vehicle);
  if (charger) params.set("charger", charger);
  if (status) params.set("status", status);
  if (search.trim()) params.set("search", search.trim());
  if (sort) { params.set("sort", sort.key); params.set("direction", sort.direction); }
  const query = params.toString();
  const { data, isLoading, isError } = useQuery({ queryKey: ["ev-charging", "list", query], queryFn: () => api<ListResponse>(`/api/ev-charging?${query}`), staleTime: 30_000 });
  const { data: metadata, isError: metadataError } = useQuery({ queryKey: ["ev-charging", "metadata"], queryFn: () => api<Metadata>("/api/ev-charging?metadata=1"), staleTime: 30_000 });
  const rows = data?.records ?? emptyRows;
  async function exportRecords() {
    const filters = new URLSearchParams(query);
    const records: RecordRow[] = [];
    for (let index = 1; ; index++) {
      filters.set("page", String(index));
      const batch = await api<ListResponse>("/api/ev-charging?" + filters);
      records.push(...batch.records);
      if (records.length >= batch.total) return records;
      if (!batch.records.length) throw new Error("Incomplete EV charging records");
    }
  }
  const toggleSort = (key: Key) => { setPage(1); setSort((current) => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" })); };

  return <Stack gap="xl" p="md">
    <VisitorBreadcrumb />
    <Group justify="space-between"><Stack gap={4}><Title order={2} c="apex">EV Charging Bills</Title><Text c="dimmed" size="sm">View EV charging records.</Text></Stack><Button data-page-action="create" component={Link} href="/dashboard/billing/ev-charging/create" leftSection={<IconPlus size={16} />} color="apex" radius="md">Add New</Button></Group>
    <ResourceListPanel exportSource={{ rows: exportRecords, columns: ["chargingNo", "resident", "vehicleNo", "chargerNo", "energy", ["amount", "status"]] }}
        title="EV Charging Bills" search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}
      filterTabs={{
        value: tab,
        onChange: value => { setTab(value); setPage(1); },
        items: [
          { value: "All", label: "All", count: !metadata || metadataError ? "?" : metadata.counts.all },
          { value: "Resident", label: "Resident", count: !metadata || metadataError ? "?" : metadata.counts.resident },
          { value: "Visitor", label: "Visitor", count: !metadata || metadataError ? "?" : metadata.counts.visitor },
        ],
      }}
    >
      <ListFilterPanel mb="xl"
        onReset={() => {
          dateRange.reset();
          setResident(null);
          setVehicle(null);
          setCharger(null);
          setStatus(null);
          setSearch("");
          setTab("All");
          setPage(1);
        }}
      ><SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="md">
        <Select label={<Text fw={700} size="xs" mb={5}>Resident</Text>} placeholder="Select Resident" data={["Yes", "No"]} value={resident} onChange={(v) => { setResident(v); setPage(1); }} size="sm" radius="md" clearable styles={{ input: { backgroundColor: "#fff" } }} />
        <Select label={<Text fw={700} size="xs" mb={5}>Vehicle No.</Text>} placeholder="Select Vehicle" data={metadata?.vehicles ?? []} value={vehicle} onChange={(v) => { setVehicle(v); setPage(1); }} size="sm" radius="md" searchable clearable disabled={!metadata} styles={{ input: { backgroundColor: "#fff" } }} />
        <Select label={<Text fw={700} size="xs" mb={5}>Charger No.</Text>} placeholder="Select Charger" data={metadata?.chargers ?? []} value={charger} onChange={(v) => { setCharger(v); setPage(1); }} size="sm" radius="md" searchable clearable disabled={!metadata} styles={{ input: { backgroundColor: "#fff" } }} />
        <Select label={<Text fw={700} size="xs" mb={5}>Status</Text>} placeholder="Select Status" data={["Charging", "Completed", "Cancelled"]} value={status} onChange={(v) => { setStatus(v); setPage(1); }} size="sm" radius="md" clearable styles={{ input: { backgroundColor: "#fff" } }} />
        <ListDateFields range={dateRange} />
      </SimpleGrid></ListFilterPanel>
      {metadataError && <Text size="sm" c="red" mb="md">Could not load filter options. Please refresh the page.</Text>}
      <Table.ScrollContainer minWidth={900}><Table verticalSpacing="md" highlightOnHover><Table.Thead bg="apex"><Table.Tr>
        <Table.Th data-export-select w={44}><ExportSelectAll ids={rows.map(record => String(record.id))} /></Table.Th>
        {columns.map(({ key, label }) => <Table.Th key={key} c="white" fz="sm" style={{ whiteSpace: "nowrap" }} aria-sort={sort?.key === key ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}><UnstyledButton onClick={() => toggleSort(key)} style={{ width: "100%", color: "inherit" }}><Group justify="space-between" gap="xs" wrap="nowrap"><span>{label}</span>{sort?.key === key ? sort.direction === "asc" ? <IconChevronUp size={14} /> : <IconChevronDown size={14} /> : <IconSelector size={14} color="#adb5bd" />}</Group></UnstyledButton></Table.Th>)}
        <Table.Th data-actions-column c="white" fz="sm" ta="right">Actions</Table.Th>
      </Table.Tr></Table.Thead><Table.Tbody>
        {rows.map((row) => <Table.Tr key={row.id}>
          <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(row.id)} /></Table.Td><Table.Td fw={700}>{row.chargingNo}</Table.Td><Table.Td>{row.resident ? "Yes" : "No"}</Table.Td><Table.Td>{row.vehicleNo}</Table.Td><Table.Td>{row.chargerNo}</Table.Td><Table.Td>{row.energy.toFixed(2)}</Table.Td><Table.Td><Stack gap={4} align="flex-start"><span>{row.amount.toLocaleString()} MMK</span><ListStatusBadge status={row.status} /></Stack></Table.Td><Table.Td><Group gap={4} justify="flex-end"><ActionIcon component={Link} href={`/dashboard/billing/ev-charging/${encodeURIComponent(row.id)}`} variant="subtle" color="gray" aria-label={`View ${row.chargingNo}`}><IconEye size={16} /></ActionIcon><ActionIcon data-page-action="edit" component={Link} href={`/dashboard/billing/ev-charging/${encodeURIComponent(row.id)}/edit`} variant="subtle" color="blue" aria-label={`Edit ${row.chargingNo}`}><IconEdit size={16} /></ActionIcon></Group></Table.Td></Table.Tr>)}
        {rows.length === 0 && <Table.Tr><Table.Td colSpan={columns.length + 2}><Text ta="center" c="dimmed" py="xl">{isLoading ? "Loading records..." : isError ? "Could not load EV charging records." : "No records found."}</Text></Table.Td></Table.Tr>}
      </Table.Tbody></Table></Table.ScrollContainer>
      <Group justify="space-between" mt="md"><Text size="sm" c="dimmed">{isLoading ? "Loading records..." : isError ? "Unable to load records." : `Showing ${rows.length ? (page - 1) * (data?.pageSize ?? 25) + 1 : 0} to ${(page - 1) * (data?.pageSize ?? 25) + rows.length} of ${data?.total ?? 0} records`}</Text>{data && data.total > data.pageSize && <Pagination total={Math.ceil(data.total / data.pageSize)} value={page} onChange={setPage} color="apex" />}</Group>
    </ResourceListPanel>
  </Stack>;
}
