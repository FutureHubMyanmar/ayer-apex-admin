"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { BookingAmountModal } from "@/components/crud/booking-amount-modal";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { IconCalendarEvent, IconEdit, IconEye, IconTrash } from "@tabler/icons-react";
import { useState } from "react";
import Link from "next/link";
import { notifications } from "@mantine/notifications";
import { ActionIcon, Alert, Group, SimpleGrid, Stack, Text, TextInput, ThemeIcon } from "@mantine/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebouncedValue } from "@mantine/hooks";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { useTranslation } from "@/hooks/useTranslation";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { api } from "@/lib/client/api";
import styles from "./booking-bills.module.css";

export type BookingBill = {
  invoice: { id: string; code: string } | null;
  billCode: string | null; issuedAt: string;
  endAt: string; duration: string; hourlyRate: string;
  id: string; code: string; kind: string; resident: string; unit: string;
  startAt: string; status: string; amount: string; value: number | null; updatedAt: string;
};

const pageSize = DEFAULT_PAGE_SIZE;
const exportColumns = [
  ["billCode", "issuedAt"], ["kind", "code"], ["resident", "unit"],
  ["startAt", "endAt", "duration"], ["amount", "hourlyRate"], "status",
];
const noWrap = () => ({ whiteSpace: "nowrap" as const });
type BillsResponse = {
  rows: BookingBill[]; total: number; currency: string; canDelete: boolean;
  tabs: { value: string; label: string; count: number }[];
};

export default function BookingBillsPage() {
  const { lang } = useTranslation();
  const title = lang === "mm" ? "ဘွတ်ကင်ဘေလ်များ" : "Booking Bills";
  const client = useQueryClient();
  const [editing, setEditing] = useState<BookingBill | null>(null);
  const [deleting, setDeleting] = useState<BookingBill | null>(null);
  const [amount, setAmount] = useState<number | string>("");
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ["booking-bills"] }),
    client.invalidateQueries({ queryKey: ["invoice-bills"] }),
  ]);
  const save = useMutation({
    mutationFn: (row: BookingBill) => api("/api/billing/booking-bills", {
      method: "PATCH", json: { id: row.id, updatedAt: row.updatedAt, amount },
    }),
    onSuccess: () => {
      setEditing(null);
      notifications.show({ color: "green", message: "Booking amount saved" });
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: ({ id, updatedAt }: BookingBill) => api("/api/billing/booking-bills", {
      method: "DELETE", json: { id, updatedAt },
    }),
    onSuccess: () => {
      setDeleting(null);
      if (page > 1 && data?.rows.length === 1) setPage(page - 1);
      notifications.show({ color: "green", message: "Booking bill deleted" });
    },
    onSettled: refresh,
  });
  const columns: DataTableColumn<BookingBill>[] = [
    { key: "billCode", label: "Bill No.", cellStyle: noWrap, render: row =>
      <Stack gap={0}>
        <Text size="sm" fw={700}>{row.billCode ?? "Not issued"}</Text>
        {row.invoice
          ? <Text component={Link} href={"/dashboard/billing/invoice/" + row.invoice.id} size="xs" c="dimmed" td="none">{row.invoice.code}</Text>
          : row.billCode && <Text size="xs" c="dimmed" title={row.issuedAt}>{row.issuedAt.slice(0, 10)}</Text>}
      </Stack> },
    { key: "kind", label: "Facility", sortKey: "kind", render: row =>
      <Group gap="xs" wrap="nowrap">
        <ThemeIcon color="cyan" variant="light" radius="md" size="md"><IconCalendarEvent size={18} /></ThemeIcon>
        <Stack gap={0}>
          <Text size="sm" fw={500} lineClamp={1} title={row.kind}>{row.kind}</Text>
          <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>{row.code}</Text>
        </Stack>
      </Group> },
    { key: "resident", label: "Resident / Unit", render: row =>
      <Stack gap={0}>
        <Text size="sm" lineClamp={1} title={row.resident}>{row.resident}</Text>
        <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>Unit: {row.unit}</Text>
      </Stack> },
    { key: "startAt", label: "Booking time", sortKey: "startAt", cellStyle: noWrap, render: row =>
      <Stack gap={0}>
        <Text size="sm">{row.startAt.slice(0, 10)}</Text>
        <Text size="xs" c="dimmed" title={row.endAt}>{row.startAt.slice(11)} · {row.duration}</Text>
      </Stack> },
    { key: "amount", label: "Amount", sortKey: "amount", cellStyle: noWrap, render: row =>
      <Stack gap={0}>
        <Text size="sm" c={row.value === null ? "dimmed" : "cyan"} fw={600}>{row.amount}</Text>
        {row.hourlyRate !== "-" && <Text size="xs" c="dimmed">{row.hourlyRate}/hr</Text>}
      </Stack> },
    { key: "status", label: "Status", sortKey: "status", render: row => <ListStatusBadge status={row.status} /> },
    { key: "actions", label: "Actions", align: "right", render: row =>
      <Group gap={4} justify="flex-end" wrap="nowrap">
        {row.billCode && <ActionIcon component={Link} variant="subtle" color="gray"
          aria-label={"View bill " + row.billCode} href={"/dashboard/billing/booking-bills/" + row.id}>
          <IconEye size={16} />
        </ActionIcon>}
        {!row.invoice && <ActionIcon data-page-action="edit" variant="subtle" color="blue" aria-label={"Edit amount " + (row.billCode ?? row.code)}
          onClick={() => { save.reset(); setEditing(row); setAmount(row.value ?? ""); }}>
          <IconEdit size={16} />
        </ActionIcon>}
        {row.billCode && !row.invoice && data?.canDelete && <ActionIcon data-page-action="delete" variant="subtle" color="red"
          aria-label={"Delete bill " + row.billCode} onClick={() => { remove.reset(); setDeleting(row); }}>
          <IconTrash size={16} />
        </ActionIcon>}
      </Group> },
  ];
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [q] = useDebouncedValue(search.trim(), 300);
  const [sort, setSort] = useState<DataTableSort>({ key: "startAt", direction: "desc" });
  const range = useListDateRange(setPage);
  const filters = { q, kind, sort: sort.key, direction: sort.direction, start: range.startDate, end: range.endDate };
  const load = (number: number, size: number, signal?: AbortSignal) => {
    const params = new URLSearchParams({ q, kind, sort: sort.key, direction: sort.direction, page: String(number), size: String(size) });
    if (range.startDate) params.set("start", range.startDate);
    if (range.endDate) params.set("end", range.endDate);
    return api<BillsResponse>("/api/billing/booking-bills?" + params, { signal });
  };
  const { data, isLoading, isError } = useQuery({
    queryKey: ["booking-bills", filters, page], queryFn: ({ signal }) => load(page, pageSize, signal),
    refetchInterval: 5000,
  });
  const changeSearch = (value: string) => { setSearch(value); setPage(1); };
  const total = data?.total ?? 0;
  const close = () => { if (!save.isPending) setEditing(null); };
  return <Stack gap="xl">
    <PageHeading breadcrumb={<VisitorBreadcrumb title={title} />} title={title}
      subtitle={lang === "mm" ? "အဆောက်အအုံဝန်ဆောင်မှုများ ကြိုတင်စာရင်းသွင်းခ၊ နှုန်းထားနှင့် ဘေလ်အခြေအနေကို ကြည့်ရှုပါ။" : "Review amenity booking charges, hourly rates, and billing status."} />
    <ResourceListPanel title="Booking Bills" search={search} onSearchChange={changeSearch}
      filterTabs={{ items: data?.tabs ?? [], value: kind, onChange: value => { setKind(value); setPage(1); } }}
      exportSource={{ columns: exportColumns, rows: async () => {
        const first = await load(1, 100);
        const rows = [...first.rows];
        for (let number = 2; number <= Math.ceil(first.total / 100); number++) rows.push(...(await load(number, 100)).rows);
        return rows;
      } }}>
      <ListFilterPanel onReset={() => { range.reset(); setKind(""); changeSearch(""); }}>
        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <TextInput label="Search" placeholder="Booking no., facility, resident or unit" value={search} onChange={event => changeSearch(event.currentTarget.value)} />
          <ListDateFields range={range} />
        </SimpleGrid>
      </ListFilterPanel>
      <div className={styles.bills}>
      <ResponsiveDataTable label="Booking Bills" columns={columns} rows={data?.rows ?? []} rowKey={row => row.id}
        sort={sort} onSort={key => {
          setSort({ key, direction: sort.key === key && sort.direction === "asc" ? "desc" : "asc" });
          setPage(1);
        }}
        message={isError ? "Could not load booking bills." : isLoading ? "Loading booking bills..." : !total ? "No booking bills found." : undefined}
        footer={<Text size="sm" c="dimmed">{total ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, total)} of {total} entries</Text>}
        pagination={{ page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)), onChange: setPage,
          label: "Booking bills", previousLabel: "Previous", nextLabel: "Next", pageLabel: number => "Page " + number }} />
      </div>
    </ResourceListPanel>
    <ConfirmDeleteModal opened={!!deleting} onClose={() => { if (!remove.isPending) setDeleting(null); }}
      onConfirm={() => deleting && remove.mutate(deleting)} title="Delete booking bill"
      recordCode={deleting?.billCode ?? undefined} recordName={deleting?.kind}
      message="Delete this bill and clear its amount? The booking will remain."
      warning="This cannot be undone. The bill will no longer appear on new invoices."
      confirmLabel="Delete" cancelLabel="Cancel" closeLabel="Close" loading={remove.isPending}>
      {remove.isError && <Alert color="red">{remove.error.message}</Alert>}
    </ConfirmDeleteModal>
    <BookingAmountModal title="Booking amount" subtitle={editing ? editing.code + " · " + editing.kind + " · " + editing.startAt : undefined}
      label={"Total amount (" + data?.currency + ")"} saveLabel="Save amount"
      description={editing ? editing.resident + " · Unit " + editing.unit : undefined}
      value={amount} onChange={setAmount} onClose={close} onSave={() => editing && save.mutate(editing)}
      pending={save.isPending} error={save.error?.message} />
  </Stack>;
}
