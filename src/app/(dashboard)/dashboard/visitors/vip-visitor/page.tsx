"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ActionIcon, Group, Image, Select, SimpleGrid, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconEye, IconSearch } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@mantine/hooks";
import { api } from "@/lib/client/api";
import type { vipPage } from "@/lib/server/vip-list";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";

type VipPage = Awaited<ReturnType<typeof vipPage>>;
const pageSize = DEFAULT_PAGE_SIZE;
type VipRow = VipPage["rows"][number];

export default function VipVisitorPage() {
  return <Suspense fallback={<Text>Loading VIP visitors…</Text>}><VipVisitorRoute /></Suspense>;
}

function VipVisitorRoute() {
  const host = useSearchParams().get("host");
  const initialHost = host === "Face" || host === "LPR" ? host : null;
  return <VipVisitorList key={initialHost ?? "all"} initialHost={initialHost} />;
}

function VipVisitorList({ initialHost }: { initialHost: "Face" | "LPR" | null }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [host, setHost] = useState<string | null>(initialHost);
  const [page, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [query] = useDebouncedValue(search.trim(), 300);
  const [sort, setSort] = useState<DataTableSort>({
    key: "requestDateTime", direction: "desc",
  });
  const filters = { sort: sort.key, direction: sort.direction, q: query, host: host ?? "", start: dateRange.startDate, end: dateRange.endDate };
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

  const current = data?.page ?? page;
  const offset = (current - 1) * pageSize;
  const details = (row: VipRow) => "/dashboard/visitors/vip-visitor/" + row.id;
  const columns: DataTableColumn<VipRow>[] = [
    { key: "image", label: "Image", render: row => (
      <Image src={images?.[row.id] ?? "/ayar-apex-icon.svg"} alt={images?.[row.id] ? "VIP visitor" : "Image unavailable"}
        w={56} h={56} fit="cover" radius="sm" fallbackSrc="/ayar-apex-icon.svg" />
    ) },
    { key: "code", label: "Visitor ID", sortKey: "code", render: row =>
      <Text component={Link} href={details(row)} size="sm" fw={600} c="#b0163f" td="underline">{row.code}</Text> },
    { key: "visitorName", label: "Name", sortKey: "visitorName", render: row => row.visitorName || "-" },
    { key: "destination", label: "Location", sortKey: "destination", render: row => row.destination || "-" },
    { key: "description", label: "Description", sortKey: "description", render: row => row.description },
    { key: "status", label: "Status", sortKey: "status", render: row =>
      <ListStatusBadge status={row.status}>{row.status || "Unknown"}</ListStatusBadge> },
    { key: "requestDateTime", label: "Date", sortKey: "requestDateTime", render: row => row.requestDateTime },
    { key: "actions", label: "Actions", align: "right", render: row => (
      <ActionIcon component={Link} href={details(row)} variant="subtle" color="gray" aria-label={`View ${row.code}`}>
        <IconEye size={16} />
      </ActionIcon>
    ) },
  ];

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
        <ListFilterPanel mb="xl" onReset={() => { dateRange.reset(); setSearch(""); setHost(null); setPage(1); }}>
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput label="Search" placeholder="Visitor ID, name, or location" leftSection={<IconSearch size={16} />} value={search} onChange={(event) => { setSearch(event.currentTarget.value); setPage(1); }} />
            <Select label="Host" placeholder="All hosts" data={["Face", "LPR"]} value={host} clearable onChange={value => { setHost(value); setPage(1); }} />
            <ListDateFields range={dateRange} />
          </SimpleGrid>
        </ListFilterPanel>
        <ResponsiveDataTable label="VIP Visitor List" rows={pageRows} columns={columns} rowKey={row => row.id}
          onRowClick={row => router.push(details(row))} serialNumber={{ label: "No." }}
          sort={sort} onSort={key => {
            setSort({ key, direction: sort.key === key && sort.direction === "asc" ? "desc" : "asc" });
            setPage(1);
          }}
          loading={isLoading}
          message={isError ? "Unable to load VIP requests." : !total && !isLoading ? "No VIP requests found." : undefined}
          footer={`Showing ${total ? offset + 1 : 0} to ${Math.min(offset + pageSize, total)} of ${total} entries`}
          pagination={{ page: current, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)), onChange: setPage,
            label: "VIP visitors", previousLabel: "Previous", nextLabel: "Next", pageLabel: n => "Page " + n }}
        />
      </ResourceListPanel>
    </Stack>
  );
}
