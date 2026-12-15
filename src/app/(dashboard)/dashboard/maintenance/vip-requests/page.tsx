"use client";

import { useState } from "react";
import Link from "next/link";
import { ActionIcon, Badge, Group, Image, Paper, Stack, Table, Text, TextInput, Title } from "@mantine/core";
import { IconEye, IconSearch } from "@tabler/icons-react";
import { useResourceList } from "@/lib/client/use-resource";

export default function VipRequestsPage() {
  const [search, setSearch] = useState("");
  const { rows, isLoading, isError } = useResourceList("maintenance-requests", { category: "VIP-Visitor" });
  const query = search.trim().toLowerCase();
  const unitLabel = (unit: unknown) => typeof unit === "string" && unit.trim() && unit !== "-" ? unit : "Condo";
  const filtered = rows.filter((row) => [row.code, unitLabel(row.unit), row.assignedStaff, row.status, row.description]
    .some((value) => String(value ?? "").toLowerCase().includes(query)));

  return (
    <Stack gap="xl">
      <div>
        <Title order={2} c="#b0163f">VIP Requests</Title>
        <Text c="dimmed" size="sm">Track VIP visitor requests and their assignments.</Text>
      </div>
      <Paper withBorder p="md" radius="md">
        <Group justify="space-between" mb="md">
          <Title order={4}>VIP Request List</Title>
          <TextInput aria-label="Search VIP requests" placeholder="Search requests" leftSection={<IconSearch size={16} />} value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
        </Group>
        {isError ? <Text c="red">Unable to load VIP requests.</Text> : (
          <Table.ScrollContainer minWidth={800}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead bg="#b0163f"><Table.Tr>
                <Table.Th c="white">No.</Table.Th><Table.Th c="white">Image</Table.Th><Table.Th c="white">Request ID</Table.Th><Table.Th c="white">Unit</Table.Th>
                <Table.Th c="white">Description</Table.Th><Table.Th c="white">Assigned Staff</Table.Th>
                <Table.Th c="white">Priority</Table.Th><Table.Th c="white">Status</Table.Th>
                <Table.Th c="white">Date</Table.Th><Table.Th c="white">Actions</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {filtered.map((row, index) => <Table.Tr key={row.id}>
                  <Table.Td>{index + 1}</Table.Td><Table.Td><Image src={`/api/vip-requests/${row.id}/image`} alt="VIP visitor" w={56} h={56} fit="cover" fallbackSrc="/favicon.ico" /></Table.Td><Table.Td>{row.code}</Table.Td><Table.Td>{unitLabel(row.unit)}</Table.Td>
                  <Table.Td>{row.description}</Table.Td><Table.Td>{row.assignedStaff}</Table.Td>
                  <Table.Td><Badge variant="light" color={row.priority === "High" || row.priority === "Urgent" ? "red" : "blue"}>{row.priority}</Badge></Table.Td>
                  <Table.Td><Badge variant="dot" color={row.status === "Completed" ? "green" : row.status === "In Progress" ? "blue" : "yellow"}>{row.status}</Badge></Table.Td>
                  <Table.Td>{row.requestDateTime}</Table.Td>
                  <Table.Td><ActionIcon component={Link} href={`/dashboard/maintenance/${row.id}`} variant="subtle" color="gray" aria-label={`View ${row.code}`}><IconEye size={16} /></ActionIcon></Table.Td>
                </Table.Tr>)}
                {!filtered.length && <Table.Tr><Table.Td colSpan={10}><Text ta="center" c="dimmed">{isLoading ? "Loading VIP requests…" : "No VIP requests found."}</Text></Table.Td></Table.Tr>}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Paper>
    </Stack>
  );
}
