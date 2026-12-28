"use client";

import { allowExport } from "@/lib/client/allow-export";

import { useTablePanels } from "@/components/admin-ui/use-table-panels";

import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ActionIcon, Button, Select, TextInput } from "@mantine/core";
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

type VisitorReport = {
  id: string; code: string; title: string; period: string; periodStart: string; periodEnd: string;
  totalVisitors: number; mostVisited: string; status: string;
};
const columnKeys = ["code", "title", "period", "totalVisitors", "mostVisited", "status", "actions"] as const;
const pageSize = DEFAULT_PAGE_SIZE;

export default function VisitorReportPage() {
  return <ExportSelectionProvider><VisitorReportContent /></ExportSelectionProvider>;
}

function VisitorReportContent() {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const t = mm ? {
    title: "ဧည့်သည်အစီရင်ခံစာ", subtitle: "ပြီးခဲ့သော ၆ လအတွင်း ဧည့်သည်နှင့် ပစ္စည်းပို့ဆောင်မှု မှတ်တမ်းများကို ကြည့်ရှုပါ။",
    table: "ဧည့်သည်အစီရင်ခံစာများ", total: "အစီရင်ခံစာစုစုပေါင်း", visitors: "ဝင်ရောက်ခဲ့သောဧည့်သည်", deliveries: "ပစ္စည်းပို့ဆောင်မှု", ongoing: "လုပ်ဆောင်ဆဲအစီရင်ခံစာ",
    search: "အစီရင်ခံစာရှာရန်", filter: "စစ်ထုတ်ရန်", from: "စတင်ရက်", to: "ပြီးဆုံးရက်", reset: "ပြန်သတ်မှတ်ရန်",
    invalid: "ပြီးဆုံးရက်သည် စတင်ရက်မတိုင်မီ မဖြစ်ရပါ", empty: "ကိုက်ညီသော အစီရင်ခံစာ မရှိပါ။", error: "အစီရင်ခံစာများ မရရှိနိုင်ပါ။", retry: "ထပ်ကြိုးစားရန်",
    columns: "ကော်လံများ", showColumns: "ပြသမည့်ကော်လံများ", showAll: "အားလုံးပြရန်", storageError: "ကော်လံရွေးချယ်မှုကို မသိမ်းနိုင်ပါ။",
    id: "အစီရင်ခံစာ ID", name: "ခေါင်းစဉ်", period: "ကာလ", count: "ဧည့်သည် / ပို့ဆောင်မှု", mostVisited: "အများဆုံးသွားရောက်ရာ", status: "အခြေအနေ", actions: "လုပ်ဆောင်ချက်",
    sortBy: "အစီအစဉ်", sortDirection: "အစီအစဉ်ပြောင်းရန်", pagination: "စာမျက်နှာများ", previous: "ရှေ့စာမျက်နှာ", next: "နောက်စာမျက်နှာ",
    showing: (start: number, end: number, total: number) => `စုစုပေါင်း ${total} ခုမှ ${start} မှ ${end} အထိ`,
  } : {
    title: "Visitor Report", subtitle: "View visitor check-ins and delivery traffic for the past six months.",
    table: "Visitor Reports", total: "Total Reports", visitors: "Visitor Check-ins", deliveries: "Deliveries", ongoing: "Ongoing Reports",
    search: "Search reports", filter: "Filters", from: "From date", to: "To date", reset: "Reset",
    invalid: "To date must be on or after From date", empty: "No reports match these filters.", error: "Visitor reports could not be loaded.", retry: "Try again",
    columns: "Columns", showColumns: "Show columns", showAll: "Show all", storageError: "Column preferences could not be saved in this browser.",
    id: "Report ID", name: "Report Title", period: "Period", count: "Visitors / Deliveries", mostVisited: "Most Visited", status: "Status", actions: "Actions",
    sortBy: "Sort by", sortDirection: "Change sort direction", pagination: "Pagination", previous: "Previous page", next: "Next page",
    showing: (start: number, end: number, total: number) => `Showing ${start} to ${end} of ${total} entries`,
  };
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { searchOpen, setSearchOpen, filterOpen, setFilterOpen } = useTablePanels();
  const searchRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const selection = useExportSelection();
  const visibility = useTableColumnVisibility("reports.visitor.v1", columnKeys);
  const query = useQuery({ queryKey: ["report", "visitor", "all"], queryFn: () => api<VisitorReport[]>("/api/reports/visitor") });
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const invalid = Boolean(from && to && from > to);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const matching = rows.filter(row => !invalid && (!from || row.periodEnd >= from) && (!to || row.periodStart <= to)
      && (!term || [row.code, row.title, row.period, row.status].some(value => String(value ?? "").toLowerCase().includes(term))));
    if (sort) matching.sort((a, b) => {
      const left = a[sort.key as keyof VisitorReport], right = b[sort.key as keyof VisitorReport];
      return String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true }) * (sort.direction === "asc" ? 1 : -1);
    });
    return matching;
  }, [rows, from, to, invalid, search, sort]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const first = filtered.length ? (currentPage - 1) * pageSize + 1 : 0;
  const last = Math.min(currentPage * pageSize, filtered.length);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const dateActive = Boolean(from || to);
  const changeSort = (key: string) => {
    setSort(current => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" }));
    setPage(1);
  };
  const reportAction = (row: VisitorReport) => <ActionIcon component={Link} href={`/dashboard/reports/visitor/${encodeURIComponent(row.id)}`}
    aria-label={`View report ${row.code}`} title="View report" variant="subtle" color="gray"><IconEye size={16} /></ActionIcon>;
  const columns: DataTableColumn<VisitorReport>[] = [
    { key: "code", label: t.id, sortKey: "code", render: row => <span className={styles.mono}>{row.code}</span> },
    { key: "title", label: t.name, sortKey: "title", render: row => <strong>{row.title}</strong> },
    { key: "period", label: t.period, sortKey: "periodStart", render: row => row.period },
    { key: "totalVisitors", label: t.count, sortKey: "totalVisitors", render: row => row.totalVisitors },
    { key: "mostVisited", label: t.mostVisited, render: row => row.mostVisited },
    { key: "status", label: t.status, render: row => <ListStatusBadge status={row.status} /> },
    { key: "actions", label: t.actions, align: "right", render: reportAction },
  ];
  const exportSource = { rows: filtered, columns: ["code", "title", "period", "totalVisitors", "mostVisited", "status", null] };
  const hidden = columnKeys.flatMap((key, index) => visibility.isVisible(key) ? [] : [index + 1]);
  const summary = [
    { metric: "records", label: t.total, value: rows.length, note: mm ? "အစီရင်ခံစာ" : "reports", tone: "neutral" },
    { metric: "visitors", label: t.visitors, value: rows.filter(row => row.id.startsWith("visitors-")).reduce((sum, row) => sum + row.totalVisitors, 0), tone: "info" },
    { metric: "deliveries", label: t.deliveries, value: rows.filter(row => row.id.startsWith("deliveries-")).reduce((sum, row) => sum + row.totalVisitors, 0), tone: "neutral" },
    { metric: "Pending", label: t.ongoing, value: rows.filter(row => row.status === "Ongoing").length, tone: "warning" },
  ].map(card => ({ ...card, value: query.data ? card.value.toLocaleString() : "—" }));
  const exportCsv = async () => {
    if (!(await allowExport("visitor-report"))) return;
    const selected = selection?.ids;
    const source = selected?.size ? filtered.filter(row => selected.has(row.id)) : filtered;
    downloadCsv("visitor-report.csv", source.map(({ code, title, period, totalVisitors, mostVisited, status }) => ({ code, title, period, totalVisitors, mostVisited, status })));
  };
  const labels = { button: t.columns, title: t.showColumns, showAll: t.showAll, storageError: t.storageError };

  return <div className={styles.page} lang={mm ? "my" : "en"}>
    <section className={styles.hero}>
      <PageHeading breadcrumb={<VisitorBreadcrumb />} title={t.title} subtitle={t.subtitle} />
      <StatisticCards cards={summary} />
      {query.isError && <div className={styles.summaryError} role="alert">{t.error} <button type="button" className={styles.retry} onClick={() => void query.refetch()}>{t.retry}</button></div>}
    </section>
    <section className={styles.directory} aria-labelledby="visitor-report-table-title">
      <div className={styles.directoryHeader}>
        <h2 id="visitor-report-table-title">{t.table}</h2>
        <div className={styles.toolbarActions}>
          <ListExportButtons title={t.table} source={exportSource} hidden={hidden} disabled={!visibility.ready || invalid || query.isLoading || query.isError} />
          <ActionIcon type="button" variant="subtle" className={styles.toolButton} data-page-action="export" aria-label="Export CSV" title="Export CSV"
            disabled={invalid || query.isLoading || query.isError || !filtered.length} onClick={exportCsv}><IconDownload size={18} /></ActionIcon>
          <ActionIcon type="button" variant="subtle" className={styles.toolButton} aria-label={t.filter} title={t.filter}
            aria-expanded={filterOpen} aria-controls="visitor-report-filters" data-open={filterOpen || undefined} data-active={dateActive || undefined}
            onClick={() => setFilterOpen(open => !open)}><IconFilter size={18} /></ActionIcon>
          <ActionIcon ref={searchButtonRef} type="button" variant="subtle" className={styles.toolButton} aria-label={t.search} title={t.search}
            aria-expanded={searchOpen} aria-controls="visitor-report-search" data-open={searchOpen || undefined} data-active={Boolean(search.trim()) || undefined}
            onClick={() => { setSearchOpen(!searchOpen); if (!searchOpen) requestAnimationFrame(() => searchRef.current?.focus()); }}><IconSearch size={18} /></ActionIcon>
          <DataTableColumnVisibilityControl columns={columns} visibility={visibility} labels={labels} iconOnly className={styles.toolButton} />
        </div>
      </div>
      {visibility.storageError && <div className={styles.storageMessage} role="status">{t.storageError}</div>}
      <div id="visitor-report-search" className={styles.searchPanel} hidden={!searchOpen}>
        <TextInput ref={searchRef} type="search" label={t.search} placeholder={t.search} leftSection={<IconSearch size={18} />}
          classNames={{ label: styles.inputLabel, input: styles.filterInput, section: styles.inputSection }}
          onKeyDown={event => { if (event.key === "Escape") { setSearchOpen(false); searchButtonRef.current?.focus(); } }}
          value={search} onChange={event => { setSearch(event.currentTarget.value); setPage(1); }} />
      </div>
      <div id="visitor-report-filters" className={styles.filterPanel} style={{ "--filter-count": 2 } as React.CSSProperties} hidden={!filterOpen}>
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
        loading={query.isLoading} message={query.isError ? t.error : !query.isLoading && !filtered.length ? t.empty : undefined}
        renderMobileCard={(row, _index, isVisible) => <div className={styles.passCard}>
          <div className={styles.cardTop}><div className={styles.personDetails}>
            {isVisible("title") && <strong>{row.title}</strong>}
            {isVisible("code") && <small className={styles.mono}>{row.code}</small>}
            {isVisible("period") && <small>{row.period}</small>}
          </div>{isVisible("status") && <ListStatusBadge status={row.status} />}</div>
          <div className={`${styles.cardBottom} ${styles.noAvatar}`}>
            <span className={styles.muted}>{[isVisible("totalVisitors") ? `${t.count}: ${row.totalVisitors}` : "", isVisible("mostVisited") ? `${t.mostVisited}: ${row.mostVisited}` : ""].filter(Boolean).join(" · ")}</span>
            {isVisible("actions") && reportAction(row)}
          </div>
        </div>}
        footer={<span className={styles.resultCount}>{t.showing(first, last, filtered.length)}</span>}
        pagination={{ page: currentPage, totalPages, onChange: setPage, label: t.pagination, previousLabel: t.previous, nextLabel: t.next, pageLabel: number => mm ? `စာမျက်နှာ ${number}` : `Page ${number}` }} />
    </section>
  </div>;
}
