"use client";

import { useState } from "react";
import Link from "next/link";
import { ActionIcon, SimpleGrid, Stack, Text, TextInput, Title } from "@mantine/core";
import { IconEye } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@mantine/hooks";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { api } from "@/lib/client/api";

export type ParkingBill = {
  id: string; code: string; plateNumber: string | null; recordedBy: string | null;
  amount: string; date: string; arrivedAt: string | null; status: string;
  owner?: string; vehicleType?: string; unit?: string; slot?: string; taskCode?: string; arrivalCode?: string;
};

const href = "/dashboard/billing/parking-bills";
const pageSize = 5;
const fields = [
  ["code", "Bill No."], ["plateNumber", "Vehicle No."], ["recordedBy", "Recorded By"],
  ["amount", "Amount"], ["date", "Recorded At"], ["status", "Status"],
] as const;
const columns: DataTableColumn<ParkingBill>[] = [
  ...fields.map(([key, label]) => ({ key, label, sortKey: key, render: (row: ParkingBill) =>
    key === "status" ? <ListStatusBadge status={row.status} /> :
    key === "code" ? <Link href={href + "/" + row.id}>{row.code}</Link> : row[key] ?? "-" })),
  { key: "actions", label: "Actions", align: "right", render: row =>
    <ActionIcon component={Link} href={href + "/" + row.id} variant="subtle" color="gray" aria-label={"View " + row.code}><IconEye size={16} /></ActionIcon> },
];

export default function ParkingBillsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [q] = useDebouncedValue(search.trim(), 300);
  const [sort, setSort] = useState<DataTableSort>({ key: "date", direction: "desc" });
  const range = useListDateRange(setPage);
  const filters = { q, sort: sort.key, direction: sort.direction, start: range.startDate, end: range.endDate };
  const load = (number: number, size: number, signal?: AbortSignal) => {
    const params = new URLSearchParams({ q, sort: sort.key, direction: sort.direction, page: String(number), size: String(size) });
    if (range.startDate) params.set("start", range.startDate);
    if (range.endDate) params.set("end", range.endDate);
    return api<{ rows: ParkingBill[]; total: number }>("/api/billing/parking-bills?" + params, { signal });
  };
  const { data, isLoading, isError } = useQuery({
    queryKey: ["parking-bills", filters, page], queryFn: ({ signal }) => load(page, pageSize, signal),
    refetchInterval: 5000,
  });
  const changeSearch = (value: string) => { setSearch(value); setPage(1); };
  const total = data?.total ?? 0;
  return <Stack gap="xl">
    <VisitorBreadcrumb items={[{ label: "Billing & Finance", href: "/dashboard/overview/billing" }, { label: "Parking Bills" }]} />
    <Title order={2}>Parking Bills</Title>
    <ResourceListPanel title="Parking Bills" search={search} onSearchChange={changeSearch}
      exportSource={{ columns: fields.map(([key]) => key), rows: async () => {
        const first = await load(1, 100);
        const rows = [...first.rows];
        for (let number = 2; number <= Math.ceil(first.total / 100); number++) rows.push(...(await load(number, 100)).rows);
        return rows;
      } }}>
      <ListFilterPanel onReset={() => { range.reset(); changeSearch(""); }}>
        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <TextInput label="Search" placeholder="Bill no., vehicle no., or staff" value={search} onChange={event => changeSearch(event.currentTarget.value)} />
          <ListDateFields range={range} />
        </SimpleGrid>
      </ListFilterPanel>
      <ResponsiveDataTable label="Parking Bills" columns={columns} rows={data?.rows ?? []} rowKey={row => row.id}
        serialNumber={{ label: "No." }} sort={sort} onSort={key => {
          setSort({ key, direction: sort.key === key && sort.direction === "asc" ? "desc" : "asc" });
          setPage(1);
        }}
        message={isError ? "Could not load parking bills." : isLoading ? "Loading parking bills..." : !total ? "No parking bills found." : undefined}
        footer={<Text size="sm" c="dimmed">{total ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, total)} of {total} entries</Text>}
        pagination={{ page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)), onChange: setPage,
          label: "Parking bills", previousLabel: "Previous", nextLabel: "Next", pageLabel: number => "Page " + number }} />
    </ResourceListPanel>
  </Stack>;
}
