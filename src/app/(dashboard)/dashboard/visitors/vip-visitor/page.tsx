"use client";

import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectAll, ExportSelectRow } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ActionIcon, Group, Image, Pagination, SimpleGrid, Stack, Table, Text, TextInput, Title, UnstyledButton } from "@mantine/core";
import { IconEye, IconSearch, IconSelector, IconChevronUp, IconChevronDown } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@mantine/hooks";
import { api } from "@/lib/client/api";
import type { vipPage } from "@/lib/server/vip-list";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";

type VipPage = Awaited<ReturnType<typeof vipPage>>;
const pageSize = 5;
const headings = [
  ["code", "Visitor ID"], ["visitorName", "Name"], ["destination", "Location"],
  ["description", "Description"], ["status", "Status"], ["requestDateTime", "Date"],
] as const;

export default function VipVisitorPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [query] = useDebouncedValue(search.trim(), 300);
  const [sort, setSort] = useState<{ key: typeof headings[number][0]; direction: "asc" | "desc" }>({
    key: "requestDateTime", direction: "desc",
  });
  const filters = { sort: sort.key, direction: sort.direction, q: query, start: dateRange.startDate, end: dateRange.endDate };
  const load = (number: number, size: number, signal?: AbortSignal) =>
    api<VipPage>("/api/vip-requests?" + new URLSearchParams({ ...filters, page: String(number), size: String(size) }), { signal });
  const { data, isLoading, isError } = useQuery({
    queryKey: ["maintenance-requests", "vip-page", filters, page],
    queryFn: ({ signal }) => load(page, pageSize, signal),
    refetchInterval: 5000,
  });
  useEffect(() => { if (data && data.page !== page) setPage(data.page); }, [data, page]);
  const pageRows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const imageIds = pageRows.filter(row => row.hasImage).map(row => row.id);
  const { data: images } = useQuery({
    queryKey: ["maintenance-requests", "vip-images", imageIds],
    queryFn: ({ signal }) => api<Record<string, string>>("/api/vip-requests?" +
      new URLSearchParams(imageIds.map(id => ["image", id])), { signal }),
    enabled: imageIds.length > 0,
    gcTime: 30_000,
    retry: false,
  });
  async function exportRows() {
    const first = await load(1, 100);
    const rows = [...first.rows];
    for (let n = 2; n <= Math.ceil(first.total / 100); n++) {
      const next = await load(n, 100);
      if (next.page !== n) break;
      rows.push(...next.rows);
    }
    return rows;
  }

  return (
    <Stack gap="xl">
      <VisitorBreadcrumb />
      <Group justify="space-between">
        <Stack gap={0}>
          <Title order={2}>VIP Visitor</Title>
          <Text c="dimmed" size="sm">Track Face and LPR arrivals and staff assignments.</Text>
        </Stack>
      </Group>
      <ResourceListPanel exportSource={{ rows: exportRows, columns: [null, null, "code", "visitorName", "destination", "description", "status", "requestDateTime"] }}
        title="VIP Visitor List" search={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}>
        <ListFilterPanel mb="xl" onReset={() => { dateRange.reset(); setSearch(""); setPage(1); }}>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
            <TextInput label="Search" placeholder="Visitor ID, name, or location" leftSection={<IconSearch size={16} />} value={search} onChange={(event) => { setSearch(event.currentTarget.value); setPage(1); }} />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>
        {isError ? <Text c="red">Unable to load VIP requests.</Text> : (
          <Table.ScrollContainer minWidth={800}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead bg="#b0163f"><Table.Tr>
                <Table.Th data-export-select w={44}><ExportSelectAll ids={pageRows.map(record => String(record.id))} /></Table.Th>
                <Table.Th c="white">No.</Table.Th><Table.Th c="white">Image</Table.Th>
                {headings.map(([key, label]) => {
                  const active = sort.key === key;
                  const Icon = !active ? IconSelector : sort.direction === "asc" ? IconChevronUp : IconChevronDown;
                  return <Table.Th key={key} c="white" aria-sort={active ? sort.direction === "asc" ? "ascending" : "descending" : "none"}>
                    <UnstyledButton type="button" style={{ display: "flex", alignItems: "center", gap: 4, font: "inherit", color: "inherit", textTransform: "inherit", whiteSpace: "nowrap" }}
                      onClick={() => {
                        setSort({ key, direction: active && sort.direction === "asc" ? "desc" : "asc" });
                        setPage(1);
                      }}>
                      {label}<Icon size={15} aria-hidden />
                    </UnstyledButton>
                  </Table.Th>;
                })}
                <Table.Th data-actions-column c="white" ta="right" aria-label="Actions"></Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>
                {pageRows.map((row, index) => <Table.Tr key={row.id} style={{ cursor: "pointer" }}
                  onClick={(event) => {
                    if (!(event.target as Element).closest("a")) router.push(`/dashboard/visitors/vip-visitor/${row.id}`);
                  }}>
                  <Table.Td data-export-select onClick={event => event.stopPropagation()}><ExportSelectRow id={String(row.id)} /></Table.Td>
                  <Table.Td>{((data?.page ?? page) - 1) * pageSize + index + 1}</Table.Td><Table.Td><Image src={images?.[row.id] ?? "/ayar-apex-icon.svg"} alt={images?.[row.id] ? "VIP visitor" : "Image unavailable"} w={56} h={56} fit="cover" fallbackSrc="/ayar-apex-icon.svg" /></Table.Td><Table.Td>{row.code}</Table.Td>
                  <Table.Td>{row.visitorName || "–"}</Table.Td>
                  <Table.Td>{row.destination || "-"}</Table.Td>
                  <Table.Td>{row.description}</Table.Td>
                  <Table.Td>
                    <ListStatusBadge status={row.status}>{row.status || "Unknown"}</ListStatusBadge>
                  </Table.Td>
                  <Table.Td>{row.requestDateTime}</Table.Td>
                  <Table.Td><Group justify="flex-end"><ActionIcon component={Link} href={`/dashboard/visitors/vip-visitor/${row.id}`} variant="subtle" color="gray" aria-label={`View ${row.code}`}><IconEye size={16} /></ActionIcon></Group></Table.Td>
                </Table.Tr>)}
                {!total && <Table.Tr><Table.Td colSpan={10}><Text ta="center" c="dimmed">{isLoading ? "Loading VIP requests…" : "No VIP requests found."}</Text></Table.Td></Table.Tr>}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        <Group justify="space-between" mt="md">
          <Text size="sm" c="dimmed">Showing {total ? ((data?.page ?? page) - 1) * pageSize + 1 : 0} to {Math.min((data?.page ?? page) * pageSize, total)} of {total} entries</Text>
          <Pagination total={Math.max(1, Math.ceil(total / pageSize))} value={data?.page ?? page} onChange={setPage} color="#b0163f" />
        </Group>
      </ResourceListPanel>
    </Stack>
  );
}
