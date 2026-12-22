"use client";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useState, type ReactNode } from "react";
import { Button, Select, SimpleGrid, TextInput } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useResourceList, type ResourceRow } from "@/lib/client/use-resource";
import { ListFilterPanel } from "@/components/crud/list-filter-panel";
import { matchesResourceSearch, ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ResponsiveDataTable, type DataTableSort } from "@/components/admin-ui/responsive-data-table";

const filterKeys = ["category", "assignedTo", "priority", "status"];
const pageSize = DEFAULT_PAGE_SIZE;

export function RequestTaskTable({ requestId, title, columns, renderActions }: {
  requestId: string;
  title: string;
  columns: [string, string, ((task: ResourceRow) => ReactNode)?][];
  renderActions: (task: ResourceRow) => ReactNode;
}) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const list = useResourceList("work-orders", { requestId });
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string | null>>({});
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const [page, setPage] = useState(1);
  const fields = columns.map(([key]) => key);
  const rows = list.rows.filter(row => matchesResourceSearch(row, search, fields)
    && filterKeys.every(key => !filters[key] || row[key] === filters[key]));
  if (sort) {
    const direction = sort.direction === "asc" ? 1 : -1;
    rows.sort((a, b) => direction * String(a[sort.key] ?? "").localeCompare(
      String(b[sort.key] ?? ""), undefined, { numeric: true }));
  }
  const totalPages = Math.ceil(rows.length / pageSize);
  const current = Math.max(1, Math.min(page, totalPages));
  const changeSearch = (value: string) => { setSearch(value); setPage(1); };
  const message = list.isLoading ? (mm ? "ရယူနေသည်…" : "Loading tasks…")
    : list.isError ? <Button variant="subtle" onClick={() => void list.refetch()}>{mm ? "ပြန်စမ်းရန်" : "Could not load tasks. Retry"}</Button>
    : !rows.length ? (mm ? "ကိုက်ညီသော လုပ်ငန်းမရှိပါ။" : "No matching tasks.") : undefined;

  return <ResourceListPanel title={title} exportSource={{ rows, columns: [null, ...fields] }}
    search={search} onSearchChange={changeSearch} filtersActive={Object.values(filters).some(Boolean)}>
    <ListFilterPanel onReset={() => { changeSearch(""); setFilters({}); }}>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 5 }}>
        <TextInput label={mm ? "လုပ်ငန်း ရှာရန်" : "Search task"} leftSection={<IconSearch size={16} />}
          placeholder={mm ? "နံပါတ်၊ လုပ်ငန်း၊ အမည်…" : "Task ID, task, person…"}
          value={search} onChange={e => changeSearch(e.currentTarget.value)} />
        {columns.filter(([key]) => filterKeys.includes(key)).map(([key, label]) => (
          <Select key={key} label={label} placeholder={mm ? "အားလုံး" : "All"} clearable searchable
            data={Array.from(new Set<string>(list.rows.map(row => row[key]).filter(Boolean))).sort()}
            value={filters[key] ?? null}
            onChange={value => { setFilters(prev => ({ ...prev, [key]: value })); setPage(1); }} />
        ))}
      </SimpleGrid>
    </ListFilterPanel>
    <ResponsiveDataTable<ResourceRow> label={title} rowKey={row => row.id} serialNumber={{ label: "No." }}
      rows={rows.slice((current - 1) * pageSize, current * pageSize)} message={message}
      columns={[
        ...columns.map(([key, label, render]) => ({
          key, label, sortKey: key,
          render: render ?? ((row: ResourceRow) => key === "status"
            ? <ListStatusBadge status={row.status} /> : row[key] || "—"),
        })),
        { key: "actions", label: mm ? "လုပ်ဆောင်ချက်များ" : "Actions", render: renderActions },
      ]}
      sort={sort} onSort={key => {
        setSort({ key, direction: sort?.key === key && sort.direction === "asc" ? "desc" : "asc" });
        setPage(1);
      }}
      pagination={totalPages > 1 ? {
        page: current, totalPages, pageSize, onChange: setPage, label: title,
        previousLabel: mm ? "ရှေ့" : "Previous", nextLabel: mm ? "နောက်" : "Next", pageLabel: n => String(n),
      } : undefined}
    />
  </ResourceListPanel>;
}
