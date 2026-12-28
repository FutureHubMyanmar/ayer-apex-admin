"use client";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useMenuMetadata, useMenuPage } from "@/lib/client/menu-page";


import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { useState } from "react";
import Link from "next/link";
import { ActionIcon, Button, Group, Stack, Text } from "@mantine/core";
import { IconEdit, IconEye, IconPlus, IconTrash } from "@tabler/icons-react";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { useTranslation } from "@/hooks/useTranslation";
import type { ResourceRow } from "@/lib/client/use-resource";
import { ResourceListPanel } from "./resource-list-panel";
import { useCrud } from "./use-crud";
import { useListFilters } from "./use-list-filters";

const pageSize = DEFAULT_PAGE_SIZE;
const statuses = ["All", "Unpaid", "Overdue", "Paid", "Cancelled"];

export function ServiceBills({ kind }: { kind: "internet" | "entertainment" }) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const title = kind === "internet" ? (mm ? "အင်တာနက်ဘေလ်များ" : "Internet Bills")
    : (mm ? "ဖျော်ဖြေရေးဘေလ်များ" : "Entertainment Bills");
  const subtitle = kind === "internet"
    ? (mm ? "အခန်းအလိုက် အင်တာနက်ဝန်ဆောင်ခ၊ ပေးချေရမည့်ရက်နှင့် ဘေလ်အခြေအနေကို ကြည့်ရှုပါ။" : "Track internet charges, due dates, and payment status by unit.")
    : (mm ? "အခန်းအလိုက် ဖျော်ဖြေရေးဝန်ဆောင်ခ၊ ပေးချေရမည့်ရက်နှင့် ဘေလ်အခြေအနေကို ကြည့်ရှုပါ။" : "Track entertainment service charges, due dates, and payment status by unit.");
  const crud = useCrud(kind + "-bills", undefined, false);
  const metadata = useMenuMetadata(kind + "-bills");
  const [status, setStatus] = useState("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const fields = { unit: "Unit", resident: "Resident", month: "Billing month" };
  const filters = useListFilters(metadata.rows, fields, () => setPage(1), () => {
    setSearch("");
    setStatus("All");
  }, row => row.dueDate);
  const pageData = useMenuPage(kind + "-bills", { page, size: pageSize, search, sort, tab: status === "All" ? null : status,
    filters: filters.values, start: filters.start, end: filters.end });
  const rows = pageData.rows;
  const totalPages = Math.max(1, Math.ceil(pageData.total / pageSize));
  const current = Math.min(page, totalPages);
  const start = (current - 1) * pageSize;
  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: "Bill ID", sortKey: "code", render: row => <Text size="sm" fw={600}>{row.code}{row.invoiceId && <Text component="span" size="xs" c="dimmed" display="block">Invoice</Text>}</Text> },
    { key: "unit", label: "Unit", sortKey: "unit", render: row => row.unit },
    { key: "resident", label: "Resident", sortKey: "resident", render: row => row.resident },
    { key: "month", label: "Billing month", render: row => row.month },
    { key: "amount", label: "Amount", sortKey: "amount", render: row => row.amount },
    { key: "dueDate", label: "Due date", sortKey: "dueDate", render: row => row.dueDate },
    { key: "status", label: "Status", sortKey: "status", render: row =>
      <ListStatusBadge status={row.status} /> },
    { key: "actions", label: "Actions", align: "right", render: row => (
      <Group gap={4} wrap="nowrap" justify="flex-end">
        <ActionIcon component={Link} href={row.invoiceId ? `/dashboard/billing/invoice/${row.invoiceId}` : `/dashboard/billing/${kind}/${row.id}`} aria-label={`View ${row.code}`} variant="subtle"><IconEye size={16} /></ActionIcon>
        {!row.invoiceId && <ActionIcon data-page-action="edit" onClick={() => crud.openEdit(row)} aria-label={`Edit ${row.code}`} variant="subtle"><IconEdit size={16} /></ActionIcon>}
        {!row.invoiceId && <ActionIcon data-page-action="delete" onClick={() => crud.confirmDelete(row)} aria-label={`Delete ${row.code}`} variant="subtle"><IconTrash size={16} /></ActionIcon>}
      </Group>
    ) },
  ];
  return <Stack gap="md">
    {crud.modal}
    <PageHeading breadcrumb={<VisitorBreadcrumb title={title} />} title={title} subtitle={subtitle}
      action={<Button data-page-action="create" leftSection={<IconPlus size={16} />} onClick={() => crud.openCreate()}>{mm ? "ဘေလ်အသစ်ထည့်ရန်" : "Add bill"}</Button>} />
    <ResourceListPanel title={title} search={search} onSearchChange={value => { setSearch(value); setPage(1); }}
      filtersActive={filters.active} exportSource={{ rows: pageData.exportRows, columns: columns.map(col => col.key === "actions" ? null : col.key) }}
      filterTabs={{ value: status, onChange: value => { setStatus(value); setPage(1); },
        items: statuses.map(value => ({ value, label: value, count: pageData.data?.counts?.[value] ?? 0 })) }}>
      {filters.panel}
      <ResponsiveDataTable label={title} columns={columns} rows={rows} rowKey={row => row.id}
        sort={sort} onSort={key => {
          setSort({ key, direction: sort?.key === key && sort.direction === "asc" ? "desc" : "asc" });
          setPage(1);
        }}
        message={(pageData.error || metadata.error) ? <Button variant="light" onClick={() => void Promise.all([pageData.refetch(), metadata.refetch()])}>Could not load bills. Retry</Button>
          : (pageData.isLoading || metadata.isLoading) ? "Loading…" : !pageData.total ? "No bills found" : null}
        footer={<Text size="sm" c="dimmed">{pageData.total ? start + 1 : 0}–{Math.min(start + pageSize, pageData.total)} of {pageData.total}</Text>}
        pagination={{ page: current, totalPages, onChange: setPage, label: title, previousLabel: "Previous", nextLabel: "Next", pageLabel: n => "Page " + n }}
        renderMobileCard={row => <Stack px="sm" pb="sm" gap={6}>{columns.map((col, i) => (
          <Group key={col.key} data-list-column={i + 1} justify="space-between">
            <Text size="xs" c="dimmed">{col.label}</Text>{col.render(row)}
          </Group>
        ))}</Stack>}
      />
    </ResourceListPanel>
  </Stack>;
}
