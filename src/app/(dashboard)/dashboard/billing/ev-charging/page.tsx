"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ActionIcon, Badge, Box, Button, Group, Paper, Select, SimpleGrid, Stack, Table, Tabs, Text, Title, UnstyledButton } from "@mantine/core";
import { IconChevronDown, IconChevronUp, IconEye, IconPlus, IconSelector } from "@tabler/icons-react";
import Link from "next/link";
import { api } from "@/lib/client/api";
import { CreateEvChargingModal } from "./create-modal";

type RecordRow = { id: string; chargingNo: string; resident: boolean; vehicleNo: string; chargerNo: string; startTime: string; endTime: string | null; energy: number; amount: number; status: string };
const emptyRows: RecordRow[] = [];
type Key = keyof RecordRow;
const columns: { key: Key; label: string }[] = [
  { key: "chargingNo", label: "Charging No." }, { key: "resident", label: "Resident" },
  { key: "vehicleNo", label: "Vehicle No." }, { key: "chargerNo", label: "Charger No." },
  { key: "energy", label: "Energy Used (kWh)" }, { key: "amount", label: "Amount" },
];

export default function EvChargingBillsPage() {
  const [creating, setCreating] = useState(false);
  const { data, isLoading, isError } = useQuery({ queryKey: ["ev-charging"], queryFn: () => api<{ records: RecordRow[] }>("/api/ev-charging") });
  const rows = data?.records ?? emptyRows;
  const [tab, setTab] = useState<string | null>("All");
  const [resident, setResident] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<string | null>(null);
  const [charger, setCharger] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: Key; direction: "asc" | "desc" } | null>(null);
  const filtered = useMemo(() => rows.filter((row) =>
    (tab === "All" || row.resident === (tab === "Resident")) &&
    (!resident || row.resident === (resident === "Yes")) &&
    (!vehicle || row.vehicleNo === vehicle) &&
    (!charger || row.chargerNo === charger) &&
    (!status || row.status === status)
  ).sort((a, b) => {
    if (!sort) return 0;
    const left = a[sort.key]; const right = b[sort.key];
    if (left == null) return right == null ? 0 : 1;
    if (right == null) return -1;
    const comparison = typeof left === "number" && typeof right === "number" ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true });
    return sort.direction === "asc" ? comparison : -comparison;
  }), [rows, tab, resident, vehicle, charger, status, sort]);
  const toggleSort = (key: Key) => setSort((current) => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" }));

  return <Stack gap="xl" p="md">
    <CreateEvChargingModal opened={creating} onClose={() => setCreating(false)} />
    <Group justify="space-between"><Stack gap={4}><Title order={2} c="#014F86">EV Charging Bills</Title><Text c="dimmed" size="sm">View EV charging records.</Text></Stack><Button onClick={() => setCreating(true)} leftSection={<IconPlus size={16} />} color="#014F86" radius="md">Add New</Button></Group>
    <Paper p="md" radius="md" withBorder shadow="sm">
      <Tabs value={tab} onChange={setTab} mb="md" color="#014F86"><Tabs.List>
        {["All", "Resident", "Visitor"].map((item) => <Tabs.Tab key={item} value={item}><Group gap="xs"><span>{item}</span><Badge size="xs" color={tab === item ? "#014F86" : "gray"}>{isLoading || isError ? "—" : item === "All" ? rows.length : rows.filter((r) => r.resident === (item === "Resident")).length}</Badge></Group></Tabs.Tab>)}
      </Tabs.List></Tabs>
      <Box mb="xl" p="md" style={{ backgroundColor: "#f8f9fa", borderRadius: 8 }}><SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="md">
        <Select label={<Text fw={700} size="xs" mb={5}>Resident</Text>} placeholder="Select Resident" data={["Yes", "No"]} value={resident} onChange={setResident} size="sm" radius="md" clearable styles={{ input: { backgroundColor: "#fff" } }} />
        <Select label={<Text fw={700} size="xs" mb={5}>Vehicle No.</Text>} placeholder="Select Vehicle" data={Array.from(new Set(rows.map((row) => row.vehicleNo)))} value={vehicle} onChange={setVehicle} size="sm" radius="md" searchable clearable styles={{ input: { backgroundColor: "#fff" } }} />
        <Select label={<Text fw={700} size="xs" mb={5}>Charger No.</Text>} placeholder="Select Charger" data={Array.from(new Set(rows.map((row) => row.chargerNo)))} value={charger} onChange={setCharger} size="sm" radius="md" searchable clearable styles={{ input: { backgroundColor: "#fff" } }} />
        <Select label={<Text fw={700} size="xs" mb={5}>Status</Text>} placeholder="Select Status" data={["Charging", "Completed", "Cancelled"]} value={status} onChange={setStatus} size="sm" radius="md" clearable styles={{ input: { backgroundColor: "#fff" } }} />
      </SimpleGrid></Box>
      <Table.ScrollContainer minWidth={900}><Table verticalSpacing="md" highlightOnHover><Table.Thead bg="#014F86"><Table.Tr>
        {columns.map(({ key, label }) => <Table.Th key={key} c="white" fz="sm" style={{ whiteSpace: "nowrap" }} aria-sort={sort?.key === key ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}><UnstyledButton onClick={() => toggleSort(key)} style={{ width: "100%", color: "inherit" }}><Group justify="space-between" gap="xs" wrap="nowrap"><span>{label}</span>{sort?.key === key ? sort.direction === "asc" ? <IconChevronUp size={14} /> : <IconChevronDown size={14} /> : <IconSelector size={14} color="#adb5bd" />}</Group></UnstyledButton></Table.Th>)}
        <Table.Th c="white" fz="sm" ta="right">Actions</Table.Th>
      </Table.Tr></Table.Thead><Table.Tbody>
        {filtered.map((row) => <Table.Tr key={row.id}><Table.Td fw={700}>{row.chargingNo}</Table.Td><Table.Td>{row.resident ? "Yes" : "No"}</Table.Td><Table.Td>{row.vehicleNo}</Table.Td><Table.Td>{row.chargerNo}</Table.Td><Table.Td>{row.energy.toFixed(2)}</Table.Td><Table.Td>{row.amount.toLocaleString()} MMK</Table.Td><Table.Td ta="right"><ActionIcon component={Link} href={`/dashboard/billing/ev-charging/${encodeURIComponent(row.id)}`} variant="subtle" color="gray" aria-label={`View ${row.chargingNo}`}><IconEye size={16} /></ActionIcon></Table.Td></Table.Tr>)}
        {filtered.length === 0 && <Table.Tr><Table.Td colSpan={columns.length + 1}><Text ta="center" c="dimmed" py="xl">{isLoading ? "Loading records..." : isError ? "Could not load EV charging records." : "No records found."}</Text></Table.Td></Table.Tr>}
      </Table.Tbody></Table></Table.ScrollContainer>
      <Text size="sm" c="dimmed" mt="md">Showing {filtered.length} of {rows.length} records</Text>
    </Paper>
  </Stack>;
}
