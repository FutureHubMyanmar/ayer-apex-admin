"use client";

import { allowExport } from "@/lib/client/allow-export";

import { useTablePanels } from "@/components/admin-ui/use-table-panels";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@mantine/hooks";
import { ActionIcon, Button, Select, TextInput } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconDownload, IconEye, IconFilter, IconRefresh, IconSearch, IconSortAscending, IconSortDescending } from "@tabler/icons-react";
import { DataTableColumnVisibilityControl, ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { useTableColumnVisibility } from "@/components/admin-ui/use-table-column-visibility";
import { ExportSelectionProvider, useExportSelection } from "@/components/crud/export-selection";
import { ListExportButtons } from "@/components/crud/list-export-buttons";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import styles from "@/components/visitor/visitor-registration.module.css";
import { useTranslation } from "@/hooks/useTranslation";
import { api } from "@/lib/client/api";
import { downloadCsv } from "@/lib/client/csv";

type OccupancyReport = {
  id: string; code: string; title: string; periodStart: string; periodEnd: string;
  totalUnits: number; occupied: number; rate: string; status: string;
};
type Summary = { buildings: number; units: number; occupied: number; available: number };
const columnKeys = ["code", "title", "totalUnits", "occupied", "rate", "status", "actions"] as const;
const pageSize = DEFAULT_PAGE_SIZE;

export default function OccupancyReportPage() {
  return <ExportSelectionProvider><OccupancyReportContent /></ExportSelectionProvider>;
}

function OccupancyReportContent() {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const t = mm ? {
    title: "နေထိုင်မှုအစီရင်ခံစာ", subtitle: "အဆောက်အဦအလိုက် နေထိုင်မှုအခြေအနေနှင့် လက်ရှိနှုန်းထားများကို ကြည့်ရှုပါ။",
    table: "နေထိုင်မှုအစီရင်ခံစာများ", buildings: "အဆောက်အဦစုစုပေါင်း", units: "အခန်းစုစုပေါင်း", occupied: "နေထိုင်ပြီး", available: "ရရှိနိုင်သောအခန်း",
    search: "အစီရင်ခံစာရှာရန်", filter: "စစ်ထုတ်ရန်", from: "စတင်ရက်", to: "ပြီးဆုံးရက်", reset: "ပြန်သတ်မှတ်ရန်",
    invalid: "ပြီးဆုံးရက်သည် စတင်ရက်မတိုင်မီ မဖြစ်ရပါ", empty: "ကိုက်ညီသော အစီရင်ခံစာ မရှိပါ။", error: "အစီရင်ခံစာများ မရရှိနိုင်ပါ။", summaryError: "အကျဉ်းချုပ် ရယူ၍မရပါ။", retry: "ထပ်ကြိုးစားရန်",
    columns: "ကော်လံများ", showColumns: "ပြသမည့်ကော်လံများ", showAll: "အားလုံးပြရန်", storageError: "ကော်လံရွေးချယ်မှုကို မသိမ်းနိုင်ပါ။",
    id: "အစီရင်ခံစာ ID", name: "ခေါင်းစဉ်", rate: "နေထိုင်မှုနှုန်း", status: "အခြေအနေ", actions: "လုပ်ဆောင်ချက်", view: "အစီရင်ခံစာကြည့်ရန်",
    sortBy: "အစီအစဉ်", sortDirection: "အစီအစဉ်ပြောင်းရန်", pagination: "စာမျက်နှာများ", previous: "ရှေ့စာမျက်နှာ", next: "နောက်စာမျက်နှာ",
    showing: (start: number, end: number, total: number) => `စုစုပေါင်း ${total} ခုမှ ${start} မှ ${end} အထိ`,
  } : {
    title: "Occupancy Report", subtitle: "View current occupancy rates and availability by building.",
    table: "Occupancy Reports", buildings: "Total Buildings", units: "Total Units", occupied: "Occupied", available: "Available Units",
    search: "Search reports", filter: "Filters", from: "From date", to: "To date", reset: "Reset",
    invalid: "To date must be on or after From date", empty: "No reports match these filters.", error: "Occupancy reports could not be loaded.", summaryError: "Occupancy totals could not be loaded.", retry: "Try again",
    columns: "Columns", showColumns: "Show columns", showAll: "Show all", storageError: "Column preferences could not be saved in this browser.",
    id: "Report ID", name: "Report Title", rate: "Occupancy Rate", status: "Status", actions: "Actions", view: "View report",
    sortBy: "Sort by", sortDirection: "Change sort direction", pagination: "Pagination", previous: "Previous page", next: "Next page",
    showing: (start: number, end: number, total: number) => `Showing ${start} to ${end} of ${total} entries`,
  };
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [term] = useDebouncedValue(search, 300);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { searchOpen, setSearchOpen, filterOpen, setFilterOpen } = useTablePanels();
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const selection = useExportSelection();
  const visibility = useTableColumnVisibility("reports.occupancy.v1", columnKeys);
  const invalid = Boolean(from && to && from > to);
  const params = new URLSearchParams({ page: String(page) });
  if (term.trim()) params.set("q", term.trim());
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  if (sort) { params.set("sort", sort.key); params.set("direction", sort.direction); }
  const query = useQuery({
    queryKey: ["report", "occupancy", params.toString()],
    queryFn: () => api<{ rows: OccupancyReport[]; total: number }>("/api/reports/occupancy?" + params),
    enabled: !invalid,
  });
  const summary = useQuery({ queryKey: ["report", "occupancy", "summary"], queryFn: () => api<Summary>("/api/reports/occupancy?summary=1") });
  const total = invalid ? 0 : query.data?.total ?? 0;
  const visible = invalid ? [] : query.data?.rows ?? [];
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (query.data && page > totalPages) setPage(totalPages);
  }, [query.data, page, totalPages]);
  const currentPage = Math.min(page, totalPages);
  const first = total ? (currentPage - 1) * pageSize + 1 : 0;
  const last = Math.min(currentPage * pageSize, total);
  const dateActive = Boolean(from || to);
  const changeSort = (key: string) => {
    setSort(current => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" }));
    setPage(1);
  };
  const reportAction = (row: OccupancyReport) => <ActionIcon component={Link} href={`/dashboard/reports/occupancy/${encodeURIComponent(row.id)}`}
    aria-label={`${t.view} ${row.code}`} title={t.view} variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>;
  const columns: DataTableColumn<OccupancyReport>[] = [
    { key: "code", label: t.id, sortKey: "code", render: row => <span className={styles.mono}>{row.code}</span> },
    { key: "title", label: t.name, sortKey: "title", render: row => <strong>{row.title}</strong> },
    { key: "totalUnits", label: t.units, sortKey: "totalUnits", render: row => row.totalUnits },
    { key: "occupied", label: t.occupied, sortKey: "occupied", render: row => row.occupied },
    { key: "rate", label: t.rate, render: row => row.rate },
    { key: "status", label: t.status, render: row => <ListStatusBadge status={row.status} /> },
    { key: "actions", label: t.actions, align: "right", render: reportAction },
  ];
  async function exportRows() {
    const all = await api<OccupancyReport[]>("/api/reports/occupancy");
    const needle = search.trim().toLowerCase();
    const matched = all.filter(row => !invalid && (!from || row.periodEnd >= from) && (!to || row.periodStart <= to)
      && (!needle || [row.code, row.title, row.status].some(value => String(value ?? "").toLowerCase().includes(needle))));
    if (sort) matched.sort((a, b) => {
      const left = a[sort.key as keyof OccupancyReport], right = b[sort.key as keyof OccupancyReport];
      return (left < right ? -1 : left > right ? 1 : 0) * (sort.direction === "asc" ? 1 : -1);
    });
    return matched;
  }
  const exportSource = { rows: exportRows, columns: ["code", "title", "totalUnits", "occupied", "rate", "status", null] };
  const hidden = columnKeys.flatMap((key, index) => visibility.isVisible(key) ? [] : [index + 1]);
  const cards = [
    { metric: "buildings", label: t.buildings, value: summary.data?.buildings, tone: "neutral" },
    { metric: "units", label: t.units, value: summary.data?.units, tone: "info" },
    { metric: "Occupied", label: t.occupied, value: summary.data?.occupied, tone: "success" },
    { metric: "Available", label: t.available, value: summary.data?.available, tone: "warning" },
  ].map(card => ({ ...card, value: card.value?.toLocaleString() ?? "—" }));
  const exportCsv = async () => {
    if (!(await allowExport("occupancy-report"))) return;
    try {
      const all = await exportRows();
      const source = selection?.ids.size ? all.filter(row => selection.ids.has(row.id)) : all;
      downloadCsv("occupancy-report.csv", source.map(({ code, title, totalUnits, occupied, rate, status }) => ({ code, title, totalUnits, occupied, rate, status })));
    } catch { notifications.show({ color: "red", message: t.error }); }
  };
  const labels = { button: t.columns, title: t.showColumns, showAll: t.showAll, storageError: t.storageError };

  return <div className={styles.page} lang={mm ? "my" : "en"}>
    <section className={styles.hero}>
      <PageHeading breadcrumb={<VisitorBreadcrumb />} title={t.title} subtitle={t.subtitle} />
      <StatisticCards cards={cards} />
      {summary.isError && <div className={styles.summaryError} role="alert">{t.summaryError} <button type="button" className={styles.retry} onClick={() => void summary.refetch()}>{t.retry}</button></div>}
    </section>
    <section className={styles.directory} aria-labelledby="occupancy-report-table-title">
      <div className={styles.directoryHeader}>
        <h2 id="occupancy-report-table-title">{t.table}</h2>
        <div className={styles.toolbarActions}>
          <ListExportButtons title={t.table} source={exportSource} hidden={hidden} disabled={!visibility.ready || invalid || query.isLoading || query.isError} />
          <ActionIcon type="button" variant="subtle" className={styles.toolButton} data-page-action="export" aria-label="Export CSV" title="Export CSV"
            disabled={invalid || query.isLoading || query.isError || !total} onClick={() => void exportCsv()}><IconDownload size={18} /></ActionIcon>
          <ActionIcon type="button" variant="subtle" className={styles.toolButton} aria-label={t.filter} title={t.filter}
            aria-expanded={filterOpen} aria-controls="occupancy-report-filters" data-open={filterOpen || undefined} data-active={dateActive || undefined}
            onClick={() => setFilterOpen(open => !open)}><IconFilter size={18} /></ActionIcon>
          <ActionIcon ref={searchButtonRef} type="button" variant="subtle" className={styles.toolButton} aria-label={t.search} title={t.search}
            aria-expanded={searchOpen} aria-controls="occupancy-report-search" data-open={searchOpen || undefined} data-active={Boolean(search.trim()) || undefined}
            onClick={() => { setSearchOpen(!searchOpen); if (!searchOpen) requestAnimationFrame(() => searchRef.current?.focus()); }}><IconSearch size={18} /></ActionIcon>
          <DataTableColumnVisibilityControl columns={columns} visibility={visibility} labels={labels} iconOnly className={styles.toolButton} />
        </div>
      </div>
      {visibility.storageError && <div className={styles.storageMessage} role="status">{t.storageError}</div>}
      <div id="occupancy-report-search" className={styles.searchPanel} hidden={!searchOpen}>
        <TextInput ref={searchRef} type="search" label={t.search} placeholder={t.search} leftSection={<IconSearch size={18} />}
          classNames={{ label: styles.inputLabel, input: styles.filterInput, section: styles.inputSection }}
          onKeyDown={event => { if (event.key === "Escape") { setSearchOpen(false); searchButtonRef.current?.focus(); } }}
          value={search} onChange={event => { setSearch(event.currentTarget.value); setPage(1); }} />
      </div>
      <div id="occupancy-report-filters" className={styles.filterPanel} style={{ "--filter-count": 2 } as React.CSSProperties} hidden={!filterOpen}>
        <TextInput type="date" label={t.from} value={from} classNames={{ label: styles.inputLabel, input: styles.filterInput }}
          onChange={event => { setFrom(event.currentTarget.value); setPage(1); }} />
        <TextInput type="date" label={t.to} value={to} error={invalid ? t.invalid : undefined} classNames={{ label: styles.inputLabel, input: styles.filterInput }}
          onChange={event => { setTo(event.currentTarget.value); setPage(1); }} />
        <div className={styles.mobileSort}>
          <Select label={t.sortBy} placeholder={t.sortBy} className={styles.mobileSortSelect}
            classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
            value={sort?.key ?? null} clearable
            data={columns.flatMap(column => visibility.isVisible(column.key) && column.sortKey && typeof column.label === "string" ? [{ value: column.sortKey, label: column.label }] : [])}
            onChange={key => { setSort(current => key ? { key, direction: current?.key === key ? current.direction : "asc" } : null); setPage(1); }} />
          <ActionIcon type="button" variant="default" className={styles.mobileSortDirection} disabled={!sort}
            aria-label={t.sortDirection} title={t.sortDirection} onClick={() => { if (sort) changeSort(sort.key); }}>
            {sort?.direction === "desc" ? <IconSortDescending size={17} /> : <IconSortAscending size={17} />}
          </ActionIcon>
        </div>
        <Button className={styles.resetButton} leftSection={<IconRefresh size={16} />} disabled={!dateActive && !search}
          onClick={() => { setFrom(""); setTo(""); setSearch(""); setPage(1); }}>{t.reset}</Button>
      </div>
      <ResponsiveDataTable label={t.table} rows={visible} columns={columns} rowKey={row => row.id}
        sort={sort} onSort={changeSort} visibility={visibility} visibilityLabels={labels} visibilityControlPlacement="external"
        loading={query.isLoading && !invalid} message={query.isError ? t.error : !invalid && !query.isLoading && !total ? t.empty : undefined}
        renderMobileCard={(row, _index, isVisible) => <div className={styles.passCard}>
          <div className={styles.cardTop}><div className={styles.personDetails}>
            {isVisible("title") && <strong>{row.title}</strong>}
            {isVisible("code") && <small className={styles.mono}>{row.code}</small>}
          </div>{isVisible("status") && <ListStatusBadge status={row.status} />}</div>
          <div className={`${styles.cardBottom} ${styles.noAvatar}`}>
            <span className={styles.muted}>{[isVisible("totalUnits") ? `${t.units}: ${row.totalUnits}` : "", isVisible("occupied") ? `${t.occupied}: ${row.occupied}` : "", isVisible("rate") ? `${t.rate}: ${row.rate}` : ""].filter(Boolean).join(" · ")}</span>
            {isVisible("actions") && reportAction(row)}
          </div>
        </div>}
        footer={<span className={styles.resultCount}>{t.showing(first, last, total)}</span>}
        pagination={{ page: currentPage, totalPages, onChange: setPage, label: t.pagination, previousLabel: t.previous, nextLabel: t.next, pageLabel: number => mm ? `စာမျက်နှာ ${number}` : `Page ${number}` }} />
    </section>
  </div>;
}
