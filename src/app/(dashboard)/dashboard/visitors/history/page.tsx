"use client";

import { useState } from "react";
import Link from "next/link";
import { ActionIcon, Button, Group, Select, Stack, TextInput } from "@mantine/core";
import { IconArrowLeft, IconDoorEnter, IconEye, IconRefresh, IconSearch, IconSortAscending, IconSortDescending, IconTrash } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import type { ResourceRow } from "@/lib/client/use-resource";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { ExportSelectionProvider } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ListExportButtons } from "@/components/crud/list-export-buttons";
import { useCrud } from "@/components/crud/use-crud";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "@/components/visitor/visitor-registration.module.css";

const pageSize = 5;
const selectStyles = { label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option };
const dateStyles = { label: styles.inputLabel, input: styles.filterInput, placeholder: styles.datePlaceholder };

export default function VisitorHistoryPage() {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const t = mm ? {
    title: "ဧည့်သည်မှတ်တမ်း", subtitle: "ဧည့်သည်များ၏ အဝင်အထွက် မှတ်တမ်းများကို ကြည့်ရှုပါ။",
    back: "ဧည့်သည်စာရင်းသို့", entries: "အဝင်အထွက်စာရင်း",
    search: "မှတ်တမ်းရှာရန်", placeholder: "ကုဒ် သို့မဟုတ် ဧည့်သည်အမည်", unit: "အိမ်ရှင်အခန်း",
    allUnits: "အခန်းအားလုံး", status: "အခြေအနေ", allStatuses: "အားလုံး", reset: "ပြန်ရှင်းရန်",
    id: "မှတ်တမ်းကုဒ်", person: "ဧည့်သည်နှင့် အိမ်ရှင်", host: "အိမ်ရှင်", purpose: "ရည်ရွယ်ချက်",
    timings: "အဝင်အထွက်အချိန်", entry: "ဝင်ချိန်", exit: "ထွက်ချိန်", actions: "လုပ်ဆောင်ချက်",
    inside: "အတွင်းရှိ", out: "ပြန်ထွက်ပြီး", view: "ကြည့်ရန်", remove: "ဖျက်ရန်",
    loading: "ရယူနေသည်…", failed: "မှတ်တမ်းများ ရယူ၍မရပါ။", empty: "မှတ်တမ်းမတွေ့ပါ။",
    previous: "ရှေ့စာမျက်နှာ", next: "နောက်စာမျက်နှာ", page: "စာမျက်နှာ",
  } : {
    title: "Visitor History", subtitle: "Track visitor arrivals and departures over time.",
    back: "Back to Visitors", entries: "Visitor Logs",
    search: "Search History", placeholder: "Search by ID or visitor", unit: "Host Unit",
    allUnits: "All Units", status: "Status", allStatuses: "All Statuses", reset: "Reset",
    id: "Entry ID", person: "Visitor & Host", host: "Host", purpose: "Purpose", timings: "Timings",
    entry: "In", exit: "Out", actions: "Actions", inside: "Inside", out: "Checked Out",
    view: "View", remove: "Delete", loading: "Loading visitor history…",
    failed: "Could not load visitor history.", empty: "No matching visits.",
    previous: "Previous page", next: "Next page", page: "Page",
  };

  const crud = useCrud("visitors");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const [unit, setUnit] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const dateRange = useListDateRange(setPage);
  const reset = () => {
    dateRange.reset();
    setUnit(null);
    setStatus(null);
    setSearch("");
    setSort(null);
    setPage(1);
  };
  const changeSort = (key: string) => {
    setSort({ key, direction: sort?.key === key && sort.direction === "asc" ? "desc" : "asc" });
    setPage(1);
  };

  const units = Array.from(new Set(crud.rows.map(row => row.hostUnit).filter((v): v is string => typeof v === "string" && !!v)));
  const statuses = [{ value: "Inside", label: t.inside }, { value: "Checked Out", label: t.out }];
  const query = search.toLowerCase().trim();
  const rows = crud.rows.filter(row =>
    dateRange.matches(row.date) && (!unit || row.hostUnit === unit) && (!status || row.historyStatus === status)
    && (!query || [row.visitor, row.code].some(value => String(value ?? "").toLowerCase().includes(query)))
  );
  if (sort) {
    const field = (row: ResourceRow) => sort.key === "entryTime" ? row._raw.checkIn : row[sort.key];
    const collator = new Intl.Collator(mm ? "my" : "en", { numeric: true, sensitivity: "base" });
    rows.sort((a, b) => collator.compare(field(a) ?? "", field(b) ?? "") * (sort.direction === "asc" ? 1 : -1));
  }
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, totalPages);
  const offset = (current - 1) * pageSize;
  const visible = rows.slice(offset, offset + pageSize);
  const range = `${rows.length ? offset + 1 : 0}–${offset + visible.length}`;

  const person = (row: ResourceRow) => (
    <div className={styles.person}>
      <span className={styles.avatar}><IconDoorEnter size={18} aria-hidden="true" /></span>
      <div className={styles.personDetails}>
        <strong title={row.visitor}>{row.visitor}</strong>
        <small>{t.host}: <span className={styles.hostValue}>{row.hostUnit}</span></small>
      </div>
    </div>
  );
  const timings = (row: ResourceRow) => (
    <Stack gap={3} className={styles.mono}>
      <span className={styles.nowrap}>{t.entry}: {row.entryTime}</span>
      <span className={`${styles.nowrap} ${styles.muted}`}>{t.exit}: {row.exitTime}</span>
    </Stack>
  );
  const badge = (row: ResourceRow) => (
    <ListStatusBadge status={row.historyStatus}>{statuses.find(s => s.value === row.historyStatus)?.label}</ListStatusBadge>
  );
  const actions = (row: ResourceRow) => (
    <div className={styles.actions}>
      <ActionIcon component={Link} href={`/dashboard/visitors/history/${encodeURIComponent(row.id)}`}
        className={`${styles.action} ${styles.viewAction}`} title={t.view} aria-label={`${t.view} ${row.code}`}><IconEye size={16} /></ActionIcon>
      <ActionIcon className={`${styles.action} ${styles.deleteAction}`} title={t.remove} aria-label={`${t.remove} ${row.code}`}
        onClick={() => crud.confirmDelete(row)}><IconTrash size={16} /></ActionIcon>
    </div>
  );
  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: t.id, sortKey: "code", render: row => <span className={styles.mono}>{row.code}</span> },
    { key: "visitor", label: t.person, sortKey: "visitor", render: person },
    { key: "purpose", label: t.purpose, sortKey: "purpose", render: row => row.purpose },
    { key: "timings", label: t.timings, sortKey: "entryTime", render: timings },
    { key: "status", label: t.status, sortKey: "historyStatus", render: badge },
    { key: "actions", label: t.actions, align: "right", render: actions },
  ];

  return (
    <div className={styles.page} lang={mm ? "my" : "en"}>
      {crud.modal}
      <header className={styles.hero}>
        <VisitorBreadcrumb title={t.title} />
        <Group justify="space-between" className={styles.heading}>
          <div><h1>{t.title}</h1><p>{t.subtitle}</p></div>
          <Button component={Link} href="/dashboard/visitors" variant="subtle" color="gray" w="fit-content"
            leftSection={<IconArrowLeft size={16} aria-hidden />}>{t.back}</Button>
        </Group>
      </header>
      <ExportSelectionProvider>
        <section className={styles.directory} aria-label={t.entries}>
          <div className={styles.directoryHeader}>
            <h2>{t.entries}</h2>
            <ListExportButtons title={t.title} source={{
              rows: rows.map(row => ({ ...row, status: row.historyStatus })),
              columns: ["code", "visitor", "hostUnit", "purpose", "entryTime", "exitTime", "status"],
            }} />
          </div>
          <div className={styles.filterPanel}>
            <TextInput label={t.search} placeholder={t.placeholder} leftSection={<IconSearch size={16} />}
              classNames={{ label: styles.inputLabel, input: styles.filterInput }} value={search}
              onChange={event => { setSearch(event.currentTarget.value); setPage(1); }} />
            <Select label={t.unit} placeholder={t.allUnits} data={units} value={unit} classNames={selectStyles}
              onChange={value => { setUnit(value); setPage(1); }} searchable clearable />
            <Select label={t.status} placeholder={t.allStatuses} data={statuses} value={status} classNames={selectStyles}
              className={styles.statusSelect} onChange={value => { setStatus(value); setPage(1); }} clearable />
            <ListDateFields range={dateRange} classNames={dateStyles} />
            <div className={styles.mobileSort}>
              <Select label={mm ? "စီရန်" : "Sort by"} className={styles.mobileSortSelect} classNames={selectStyles}
                data={columns.flatMap(column => column.sortKey ? [{ value: column.sortKey, label: String(column.label) }] : [])}
                value={sort?.key ?? null} onChange={key => key ? changeSort(key) : setSort(null)} clearable />
              <ActionIcon className={styles.mobileSortDirection} variant="default" disabled={!sort}
                aria-label={mm ? "အစီအစဉ်ပြောင်းရန်" : "Reverse sort order"} onClick={() => sort && changeSort(sort.key)}>
                {sort?.direction === "desc" ? <IconSortDescending size={17} /> : <IconSortAscending size={17} />}
              </ActionIcon>
            </div>
            <Button type="button" variant="default" className={styles.resetButton} leftSection={<IconRefresh size={16} />}
              disabled={!dateRange.active && !search && !unit && !status && !sort} onClick={reset}>{t.reset}</Button>
          </div>
          <ResponsiveDataTable label={t.title} rows={visible} columns={columns} rowKey={row => row.id}
            sort={sort} onSort={changeSort} serialNumber={{ label: mm ? "စဉ်" : "No." }}
            message={crud.isLoading ? t.loading : crud.error ? t.failed : !rows.length ? t.empty : undefined}
            renderMobileCard={row => (
              <div className={styles.passCard}>
                <Group justify="space-between" gap="xs">{person(row)}{badge(row)}</Group>
                <span className={styles.muted}>{row.code} · {row.purpose}</span>
                <Group justify="space-between" gap="xs">{timings(row)}{actions(row)}</Group>
              </div>
            )}
            footer={<span className={styles.resultCount}>{mm ? `စုစုပေါင်း ${rows.length} မှ ${range}` : `Showing ${range} of ${rows.length} entries`}</span>}
            pagination={{ page: current, pageSize, totalPages, onChange: setPage, label: t.entries,
              previousLabel: t.previous, nextLabel: t.next, pageLabel: number => `${t.page} ${number}` }} />
        </section>
      </ExportSelectionProvider>
    </div>
  );
}
