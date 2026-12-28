"use client";

import { useTablePanels } from "@/components/admin-ui/use-table-panels";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useMenuMetadata, useMenuPage } from "@/lib/client/menu-page";


import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectionProvider } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ListExportButtons } from "@/components/crud/list-export-buttons";


import { ActionIcon, Button, Select, TextInput, UnstyledButton } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { IconEdit, IconEye, IconFilter, IconRefresh, IconSearch, IconSortAscending, IconSortDescending, IconTrash, IconTruck, IconX } from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { DataTableColumnVisibilityControl, ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import { useTableColumnVisibility } from "@/components/admin-ui/use-table-column-visibility";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { type DeliveryLogSort, type DeliveryLogSortKey } from "@/lib/admin-ui/delivery-logs";
import { SERIAL_COLUMN_KEY } from "@/lib/admin-ui/table-column-visibility";
import { detailText } from "@/lib/admin-ui/visitor-pass-detail";
import { api } from "@/lib/client/api";
import { useResourceList, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import type { DashboardSummary } from "@/lib/dashboard-summary";
import styles from "./visitor-registration.module.css";
import deliveryStyles from "./delivery-logs.module.css";

const columnKeys = ["code", "companyUnit", "item", "arrival", "status", "actions"] as const;
const sortColumns: Record<DeliveryLogSortKey, string> = { code: "code", company: "companyUnit", unit: "companyUnit", item: "item", arrival: "arrival", status: "status" };
type Language = "en" | "mm";

const words = {
  en: {
    title: "Delivery Logs", subtitle: "Monitor and record all courier and food delivery arrivals.",
    log: "Log Delivery", logMobile: "Log Delivery", total: "Total Deliveries", entries: "entries", arrived: "Arrived", delivered: "Delivered",
    done: "done", table: "Delivery Logs", compactTable: "Delivery Logs",
    searchLabel: "Search Delivery", searchPlaceholder: "Search Company or ID", searchButton: "Search", searchActive: "Search (active)", clearSearch: "Clear search",
    filterButton: "Filters", filterActive: "Filters (active)", unit: "Unit", allUnits: "Select Unit", item: "Item Type", allItems: "Select Type",
    status: "Status", allStatuses: "Select Status", reset: "Reset", resetFilters: "Reset filters and search", sortBy: "Sort by",
    sortDirection: "Sort direction", sortAscending: "Sort ascending", sortDescending: "Sort descending",
    serial: "No.", code: "ID", companyUnit: "Company & Unit", arrival: "Arrival Time", actions: "Actions", to: "To",
    view: "View delivery", edit: "Edit delivery", remove: "Delete delivery",
    loading: "Loading deliveries…", failed: "Deliveries could not be loaded.", summaryFailed: "Delivery totals could not be loaded.", retry: "Try again",
    empty: "No deliveries yet.", noMatch: "No deliveries match these filters.", limited: "First 5,000 records",
    pagination: "Pagination", previousPage: "Previous page", nextPage: "Next page", pageNumber: (page: number) => `Page ${page}`,
    showing: (start: number, end: number, total: number) => `Showing ${start} to ${end} of ${total} entries`,
    deleteTitle: "Delete Delivery", deleteSubtitle: "Confirm the delivery before deleting.", deleteMessage: "Are you sure you want to delete this delivery?",
    deleteWarning: "This action cannot be undone.", deleteConfirm: "Delete Delivery", cancel: "Cancel", closeModal: "Close modal",
    statuses: { Arrived: "Arrived", Delivered: "Delivered", Returned: "Returned", Pending: "Pending" },
  },
  mm: {
    title: "ပို့ဆောင်မှုမှတ်တမ်းများ", subtitle: "ချောပို့နှင့် အစားအသောက်ပို့ဆောင်မှုများကို စောင့်ကြည့်မှတ်တမ်းတင်ပါ။",
    log: "ပို့ဆောင်မှုမှတ်တမ်းတင်ရန်", logMobile: "မှတ်တမ်းတင်ရန်", total: "ပို့ဆောင်မှုစုစုပေါင်း", entries: "ခု", arrived: "ရောက်ရှိပြီး", delivered: "ပေးအပ်ပြီး",
    done: "ပြီးစီး", table: "ပို့ဆောင်မှုမှတ်တမ်းများ", compactTable: "ပို့ဆောင်မှုစာရင်း",
    searchLabel: "ပို့ဆောင်မှုရှာရန်", searchPlaceholder: "ကုမ္ပဏီ သို့မဟုတ် နံပါတ်ဖြင့်ရှာပါ", searchButton: "ရှာဖွေရန်", searchActive: "ရှာဖွေမှု ရှိနေသည်", clearSearch: "ရှာဖွေမှု ရှင်းရန်",
    filterButton: "စစ်ထုတ်ရန်", filterActive: "စစ်ထုတ်မှု ရှိနေသည်", unit: "အခန်း", allUnits: "အခန်းရွေးပါ", item: "ပစ္စည်းအမျိုးအစား", allItems: "အမျိုးအစားရွေးပါ",
    status: "အခြေအနေ", allStatuses: "အခြေအနေရွေးပါ", reset: "ပြန်စရန်", resetFilters: "စစ်ထုတ်မှုနှင့် ရှာဖွေမှု ပြန်စရန်", sortBy: "စီရန်",
    sortDirection: "စီစဉ်ပုံ", sortAscending: "ငယ်စဉ်ကြီးလိုက် စီရန်", sortDescending: "ကြီးစဉ်ငယ်လိုက် စီရန်",
    serial: "စဉ်", code: "နံပါတ်", companyUnit: "ကုမ္ပဏီနှင့် အခန်း", arrival: "ရောက်ရှိချိန်", actions: "လုပ်ဆောင်ချက်များ", to: "သို့",
    view: "ပို့ဆောင်မှုကြည့်ရန်", edit: "ပို့ဆောင်မှု ပြင်ရန်", remove: "ပို့ဆောင်မှု ဖျက်ရန်",
    loading: "ပို့ဆောင်မှုမှတ်တမ်းများ ရယူနေသည်…", failed: "ပို့ဆောင်မှုမှတ်တမ်းများ ရယူ၍မရပါ။", summaryFailed: "ပို့ဆောင်မှုအရေအတွက်များ ရယူ၍မရပါ။", retry: "ထပ်စမ်းရန်",
    empty: "ပို့ဆောင်မှုမှတ်တမ်း မရှိသေးပါ။", noMatch: "ကိုက်ညီသော ပို့ဆောင်မှုမှတ်တမ်း မရှိပါ။", limited: "ပထမဆုံး မှတ်တမ်း ၅,၀၀၀",
    pagination: "စာမျက်နှာများ", previousPage: "ယခင်စာမျက်နှာ", nextPage: "နောက်စာမျက်နှာ", pageNumber: (page: number) => `စာမျက်နှာ ${page}`,
    showing: (start: number, end: number, total: number) => `${total} ခုအနက် ${start} မှ ${end} အထိ`,
    deleteTitle: "ပို့ဆောင်မှု ဖျက်ရန်", deleteSubtitle: "မဖျက်မီ မှတ်တမ်းကို စစ်ဆေးပါ။", deleteMessage: "ဤပို့ဆောင်မှုမှတ်တမ်းကို ဖျက်မှာ သေချာပါသလား။",
    deleteWarning: "ဖျက်ပြီးပါက ပြန်လည်ရယူ၍ မရပါ။", deleteConfirm: "ဖျက်ရန်", cancel: "မလုပ်တော့ပါ", closeModal: "ပိတ်ရန်",
    statuses: { Arrived: "ရောက်ရှိပြီး", Delivered: "ပေးအပ်ပြီး", Returned: "ပြန်ပို့ပြီး", Pending: "စောင့်ဆိုင်းဆဲ" },
  },
} as const;

const value = (item: unknown) => detailText(item) ?? "—";
const options = (rows: ResourceRow[], key: string) => Array.from(new Set(rows.flatMap((row) => {
  const text = detailText(row[key]);
  return text ? [text] : [];
}))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

function DeliveryStatus({ status, lang }: { status: string; lang: Language }) {
  const label = (words[lang].statuses as Record<string, string>)[status] ?? status;
  return <ListStatusBadge status={status}>{label}</ListStatusBadge>;
}

export function DeliveryLogs() {
  const { lang } = useTranslation();
  const t = words[lang];
  const metadata = useMenuMetadata("deliveries");
  const { remove } = useResourceMutations("deliveries");
  const summary = useQuery({ queryKey: ["menu-summary", "/api/resources/deliveries/summary"], queryFn: () => api<DashboardSummary>("/api/resources/deliveries/summary"), staleTime: 30_000 });
  const [search, setSearch] = useState("");
  const { searchOpen, setSearchOpen, filterOpen, setFilterOpen } = useTablePanels();
  const [unit, setUnit] = useState<string | null>(null);
  const [item, setItem] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [sort, setSort] = useState<DeliveryLogSort | null>(null);
  const [page, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [deleteRow, setDeleteRow] = useState<ResourceRow | null>(null);
  const deleting = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const visibility = useTableColumnVisibility("visitors.delivery.logs", columnKeys, true);
  const pageSize = DEFAULT_PAGE_SIZE;

  useEffect(() => {
    if (visibility.ready && sort && visibility.hidden.includes(sortColumns[sort.key])) { setSort(null); setPage(1); }
  }, [visibility.ready, visibility.hidden, sort]);

  const pageData = useMenuPage("deliveries", { page, search, start: dateRange.startDate, end: dateRange.endDate,
    sort, filters: { unit, item, status } });
  const filtered = pageData.rows;
  const totalPages = Math.max(1, Math.ceil(pageData.total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered;
  const first = pageData.total ? (currentPage - 1) * pageSize + 1 : 0;
  const last = Math.min(currentPage * pageSize, pageData.total);
  const hasSelectFilters = dateRange.active || Boolean(unit || item || status);
  const hasFilters = Boolean(search.trim()) || hasSelectFilters;
  const resetFilters = () => { dateRange.reset(); setSearch(""); setUnit(null); setItem(null); setStatus(null); setPage(1); };
  const changeSort = (key: string) => {
    const nextKey = key as DeliveryLogSortKey;
    setSort((current) => ({ key: nextKey, direction: current?.key === nextKey && current.direction === "asc" ? "desc" : "asc" }));
    setPage(1);
  };
  const countStatus = (name: string) => summary.data?.statuses.find((entry) => entry.name === name)?.value ?? 0;
  const confirmDelete = async () => {
    if (!deleteRow || deleting.current) return;
    deleting.current = true;
    try { await remove.mutateAsync(deleteRow.id); setDeleteRow(null); }
    catch { /* The resource mutation reports errors. */ }
    finally { deleting.current = false; }
  };
  const actions = (row: ResourceRow) => <div className={styles.actions}>
    <ActionIcon component={Link} href={`/dashboard/visitors/delivery/${encodeURIComponent(row.id)}`} variant="light" className={`${styles.action} ${styles.viewAction}`} title={`${t.view}: ${value(row.code)}`} aria-label={`${t.view}: ${value(row.code)}`}><IconEye size={16} /></ActionIcon>
    <ActionIcon data-page-action="edit" component={Link} href={`/dashboard/visitors/delivery/${encodeURIComponent(row.id)}/edit`} variant="light" className={`${styles.action} ${styles.editAction}`} title={`${t.edit}: ${value(row.code)}`} aria-label={`${t.edit}: ${value(row.code)}`}><IconEdit size={16} /></ActionIcon>
    <ActionIcon data-page-action="delete" type="button" variant="light" className={`${styles.action} ${styles.deleteAction}`} title={`${t.remove}: ${value(row.code)}`} aria-label={`${t.remove}: ${value(row.code)}`} onClick={() => setDeleteRow(row)}><IconTrash size={16} /></ActionIcon>
  </div>;
  const company = (row: ResourceRow) => <div className={styles.person}>
    <span className={deliveryStyles.companyIcon} aria-hidden="true"><IconTruck size={18} /></span>
    <div className={deliveryStyles.companyDetails}><strong title={value(row.company)}>{value(row.company)}</strong><small>{t.to}: {value(row.unit)}</small></div>
  </div>;
  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: t.code, sortKey: "code", render: (row) => <span className={styles.mono}>{value(row.code)}</span> },
    { key: "companyUnit", label: t.companyUnit, sortKey: "company", render: company },
    { key: "item", label: t.item, sortKey: "item", render: (row) => <span className={deliveryStyles.item}>{value(row.item)}</span> },
    { key: "arrival", label: t.arrival, sortKey: "arrival", render: (row) => <span className={`${styles.mono} ${styles.muted} ${styles.nowrap}`}>{value(row.arrival)}</span> },
    { key: "status", label: t.status, sortKey: "status", render: (row) => <DeliveryStatus status={value(row.status)} lang={lang} /> },
    { key: "actions", label: t.actions, align: "right", render: actions },
  ];
  const serialNumber = { label: t.serial };
  const visibilityLabels = lang === "mm"
    ? { button: "ကော်လံများ", title: "ပြသမည့် ကော်လံများ", showAll: "အားလုံးပြရန်", storageError: "ကော်လံရွေးချယ်မှုကို ဤ browser တွင် မသိမ်းနိုင်ပါ။", minimumOne: "အချက်အလက် ကော်လံ အနည်းဆုံးတစ်ခု ပြထားရပါမည်။" }
    : { button: "Columns", title: "Show columns", showAll: "Show all", storageError: "Column preferences could not be saved in this browser.", minimumOne: "Keep at least one data column visible." };
  const message = (pageData.isLoading || metadata.isLoading) ? t.loading : (pageData.isError || metadata.isError) ? <>{t.failed} <UnstyledButton className={styles.retry} onClick={() => void Promise.all([pageData.refetch(), metadata.refetch()])}>{t.retry}</UnstyledButton></> : !pageData.total ? hasFilters ? t.noMatch : t.empty : undefined;

  return <div className={styles.page} lang={lang === "mm" ? "my" : "en"}>
    <section className={styles.hero} aria-labelledby="delivery-page-title">
      <VisitorBreadcrumb items={[{ label: lang === "mm" ? "ဧည့်သည်" : "Visitor", href: "/dashboard/overview/visitors" }, { label: t.title }]} />
      <div className={styles.heading}>
        <div><h1 id="delivery-page-title">{t.title}</h1><p>{t.subtitle}</p></div>
        <Button data-page-action="create" component={Link} href="/dashboard/visitors/delivery/create" className={styles.createButton} leftSection={<IconTruck size={18} />}><span className={styles.desktopCreate}>{t.log}</span><span className={styles.mobileCreate}>{t.logMobile}</span></Button>
      </div>
      <StatisticCards cards={[
        { metric: "deliveries", label: t.total, value: summary.data?.total.toLocaleString() ?? "—", note: summary.data ? `${summary.data.total} ${t.entries}` : "—", tone: "neutral" },
        { metric: "arrived", label: t.arrived, value: summary.data ? countStatus("Arrived").toLocaleString() : "—", note: t.arrived, tone: "info" },
        { metric: "delivered", label: t.delivered, value: summary.data ? countStatus("Delivered").toLocaleString() : "—", note: summary.data ? `${summary.data.total ? Math.round(countStatus("Delivered") / summary.data.total * 100) : 0}% ${t.done}` : "—", tone: "success" },
      ]} />
      {summary.isError && <div className={styles.summaryError} role="alert">{t.summaryFailed} <UnstyledButton className={styles.retry} onClick={() => void summary.refetch()}>{t.retry}</UnstyledButton></div>}
    </section>

    <ExportSelectionProvider><section className={styles.directory} aria-labelledby="delivery-table-title">
      <div className={styles.directoryHeader}>
        <h2 id="delivery-table-title" title={t.table} aria-label={t.table}>{lang === "mm" ? <><span className={styles.fullTableTitle}>{t.table}</span><span className={styles.compactTableTitle}>{t.compactTable}</span></> : t.table}</h2>
        <div className={styles.toolbarActions}>
          <ListExportButtons title={t.table} disabled={!visibility.ready} hidden={columns.flatMap((c, i) => visibility.isVisible(c.key) ? [] : [i + 1])}
            source={{ rows: pageData.exportRows, columns: ["code", ["company", "unit"], "item", "arrival", "status"] }} />
          <ActionIcon type="button" variant="subtle" className={styles.toolButton} aria-label={hasSelectFilters ? t.filterActive : t.filterButton} title={hasSelectFilters ? t.filterActive : t.filterButton}
            aria-expanded={filterOpen} aria-controls="delivery-filters" data-open={filterOpen || undefined} data-active={hasSelectFilters || undefined} onClick={() => setFilterOpen((open) => !open)}><IconFilter size={18} aria-hidden="true" /></ActionIcon>
          <ActionIcon ref={searchButtonRef} type="button" variant="subtle" className={styles.toolButton} aria-label={search.trim() ? t.searchActive : t.searchButton} title={search.trim() ? t.searchActive : t.searchButton}
            aria-expanded={searchOpen} aria-controls="delivery-search" data-open={searchOpen || undefined} data-active={Boolean(search.trim()) || undefined} onClick={() => { setSearchOpen(!searchOpen); if (!searchOpen) requestAnimationFrame(() => searchRef.current?.focus()); }}><IconSearch size={18} aria-hidden="true" /></ActionIcon>
          <DataTableColumnVisibilityControl columns={columns} serialNumber={serialNumber} visibility={visibility} labels={visibilityLabels} iconOnly className={styles.toolButton} />
        </div>
      </div>
      {visibility.storageError && <div className={styles.storageMessage} role="status">{visibilityLabels.storageError}</div>}
      <div id="delivery-search" className={styles.searchPanel} hidden={!searchOpen}>
        <TextInput ref={searchRef} label={t.searchLabel} aria-label={t.searchLabel} placeholder={t.searchPlaceholder} type="search" leftSection={<IconSearch size={18} />} leftSectionWidth={36}
          rightSection={search ? <ActionIcon type="button" variant="subtle" color="gray" aria-label={t.clearSearch} title={t.clearSearch} onClick={() => { setSearch(""); setPage(1); searchRef.current?.focus(); }}><IconX size={16} aria-hidden="true" /></ActionIcon> : undefined}
          rightSectionPointerEvents={search ? "all" : "none"} classNames={{ label: styles.inputLabel, input: styles.filterInput, section: styles.inputSection }}
          value={search} onChange={(event) => { setSearch(event.currentTarget.value); setPage(1); }} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); setSearchOpen(false); searchButtonRef.current?.focus(); } }} />
      </div>
      <div id="delivery-filters" className={styles.filterPanel} hidden={!filterOpen}>
        <Select label={t.unit} aria-label={t.unit} placeholder={t.allUnits} classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
          value={unit} onChange={(next) => { setUnit(next); setPage(1); }} data={options(metadata.rows, "unit")} searchable clearable />
        <Select label={t.item} aria-label={t.item} placeholder={t.allItems} classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
          value={item} onChange={(next) => { setItem(next); setPage(1); }} data={options(metadata.rows, "item")} searchable clearable />
        <Select label={t.status} aria-label={t.status} placeholder={t.allStatuses} className={styles.statusSelect} classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
          value={status} onChange={(next) => { setStatus(next); setPage(1); }} data={Array.from(new Set(["Arrived", "Delivered", "Returned", ...options(metadata.rows, "status")])).map((entry) => ({ value: entry, label: (t.statuses as Record<string, string>)[entry] ?? entry }))} clearable />
        <ListDateFields range={dateRange} classNames={{ label: styles.inputLabel, input: styles.filterInput, placeholder: styles.datePlaceholder }} />
        <div className={styles.mobileSort} lang={lang === "mm" ? "my" : "en"}>
          <Select label={t.sortBy} aria-label={t.sortBy} placeholder={t.sortBy} className={styles.mobileSortSelect} classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
            value={sort?.key ?? null} onChange={(key) => { setSort((current) => key ? { key: key as DeliveryLogSortKey, direction: current?.key === key ? current.direction : "asc" } : null); setPage(1); }}
            data={columns.flatMap((column) => visibility.isVisible(column.key) && column.sortKey && typeof column.label === "string" ? [{ value: column.sortKey, label: column.label }] : [])} clearable />
          <ActionIcon type="button" variant="default" className={styles.mobileSortDirection} disabled={!sort} aria-label={!sort ? t.sortDirection : sort.direction === "asc" ? t.sortDescending : t.sortAscending}
            title={!sort ? t.sortDirection : sort.direction === "asc" ? t.sortDescending : t.sortAscending} onClick={() => { if (sort) changeSort(sort.key); }}>
            {sort?.direction === "desc" ? <IconSortDescending size={17} /> : <IconSortAscending size={17} />}
          </ActionIcon>
        </div>
        <Button type="button" variant="default" className={styles.resetButton} leftSection={<IconRefresh size={16} />} aria-label={t.resetFilters} onClick={resetFilters} disabled={!search && !hasSelectFilters}>{t.reset}</Button>
      </div>
      <ResponsiveDataTable label={t.table} rows={visible} columns={columns} rowKey={(row) => row.id} sort={sort} onSort={changeSort} message={message}
        visibility={visibility} visibilityLabels={visibilityLabels} visibilityControlPlacement="external" serialNumber={serialNumber}
        renderMobileCard={(row, index, isVisible) => {
          const meta = [isVisible(SERIAL_COLUMN_KEY) ? `#${first + index}` : null, isVisible("code") ? value(row.code) : null].filter((entry) => entry !== null);
          const details = [isVisible("item") ? value(row.item) : null, isVisible("arrival") ? value(row.arrival) : null].filter((entry) => entry !== null);
          return <div className={styles.passCard}>
            {(isVisible("companyUnit") || meta.length > 0 || isVisible("status")) && <div className={styles.cardTop}>
              {(isVisible("companyUnit") || meta.length > 0) && <div className={styles.person}>
                {isVisible("companyUnit") && <span className={deliveryStyles.companyIcon} aria-hidden="true"><IconTruck size={18} /></span>}
                <div className={deliveryStyles.companyDetails}>{isVisible("companyUnit") && <><strong title={value(row.company)}>{value(row.company)}</strong><small>{t.to}: {value(row.unit)}</small></>}{meta.length > 0 && <small className={styles.mono}>{meta.join(" · ")}</small>}</div>
              </div>}
              {isVisible("status") && <DeliveryStatus status={value(row.status)} lang={lang} />}
            </div>}
            {(details.length > 0 || isVisible("actions")) && <div className={[styles.cardBottom, !isVisible("companyUnit") ? styles.noAvatar : ""].join(" ")}>
              {details.length > 0 && <span className={`${styles.mono} ${styles.muted}`}>{details.join(" · ")}</span>}{isVisible("actions") && actions(row)}
            </div>}
          </div>;
        }}
        footer={<span className={styles.resultCount}>{t.showing(first, last, pageData.total)}</span>}
        pagination={{ page: currentPage, pageSize, totalPages, onChange: setPage, label: t.pagination, previousLabel: t.previousPage, nextLabel: t.nextPage, pageLabel: t.pageNumber }} />
    </section></ExportSelectionProvider>

    <ConfirmDeleteModal opened={!!deleteRow} onClose={() => { if (!deleting.current) setDeleteRow(null); }} onConfirm={() => void confirmDelete()}
      title={t.deleteTitle} subtitle={t.deleteSubtitle} message={t.deleteMessage} warning={t.deleteWarning} recordCode={detailText(deleteRow?.code)} recordName={detailText(deleteRow?.company)}
      confirmLabel={t.deleteConfirm} cancelLabel={t.cancel} closeLabel={t.closeModal} lang={lang === "mm" ? "my" : "en"} loading={remove.isPending} />
  </div>;
}
