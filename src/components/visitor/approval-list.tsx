"use client";

import { useTablePanels } from "@/components/admin-ui/use-table-panels";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useMenuMetadata, useMenuPage } from "@/lib/client/menu-page";


import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectionProvider } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ListExportButtons } from "@/components/crud/list-export-buttons";


import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ActionIcon, Button, Select, TextInput, UnstyledButton } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { IconEye, IconFilter, IconRefresh, IconSearch, IconSortAscending, IconSortDescending, IconTrash, IconX } from "@tabler/icons-react";
import { approvalStatusLabel } from "@/components/admin-ui/visitor-approval-status-badge";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { DataTableColumnVisibilityControl, ResponsiveDataTable, type DataTableColumn } from "@/components/admin-ui/responsive-data-table";
import { useTableColumnVisibility } from "@/components/admin-ui/use-table-column-visibility";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { SERIAL_COLUMN_KEY } from "@/lib/admin-ui/table-column-visibility";
import { detailText } from "@/lib/admin-ui/visitor-pass-detail";
import { hostUnitDetailHref } from "@/lib/admin-ui/visitor-registration-columns";
import { APPROVAL_STATUSES, buildApprovalListHref, loadApprovalReturnContext, parseApprovalListParams, saveApprovalReturnContext, type ApprovalListContext, type ApprovalSortKey, type ApprovalStatusFilter } from "@/lib/admin-ui/visitor-approval-nav";
import { api } from "@/lib/client/api";
import { useResourceList, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import type { DashboardSummary } from "@/lib/dashboard-summary";
import styles from "./visitor-registration.module.css";
import approvalStyles from "./approval-list.module.css";

const columnKeys = ["code", "visitor", "hostUnit", "gate", "requestedAt", "status", "actions"] as const;

const labels = {
  en: {
    visitorModule: "Visitor", title: "Visitor Approvals", subtitle: "Review and approve visitor access requests.",
    total: "Total Requests", pending: "Pending", approved: "Approved", rejected: "Rejected",
    entries: "entries", table: "Approval Requests", tableCompact: "Approval Requests", searchLabel: "Search Approval", searchPlaceholder: "Search Request ID or Visitor",
    searchButton: "Search", searchActive: "Search (active)", clearSearch: "Clear search",
    filterButton: "Filters", filterActive: "Filters (active)", unit: "Host Unit", allUnits: "All Units", status: "Status", allStatuses: "All Status",
    reset: "Reset", resetFilters: "Reset filters and search", sortBy: "Sort by", sortDirection: "Sort direction", sortAscending: "Sort ascending", sortDescending: "Sort descending",
    serial: "No.", code: "Request ID", visitor: "Visitor", host: "Host", gate: "Gate", requested: "Requested At", actions: "Actions",
    review: "Review request", remove: "Delete request", loading: "Loading requests…",
    failed: "Requests could not be loaded.", summaryFailed: "Approval totals could not be loaded.", retry: "Try again",
    empty: "No requests yet.", noMatch: "No requests match these filters.", limited: "First 5,000 records",
    pagination: "Pagination", previousPage: "Previous page", nextPage: "Next page", pageNumber: (page: number) => `Page ${page}`,
    showing: (first: number, last: number, total: number) => `Showing ${first} to ${last} of ${total} entries`,
    deleteTitle: "Delete Approval Request", deleteSubtitle: "Confirm the request before deleting.",
    deleteMessage: "Are you sure you want to delete this approval request?", deleteWarning: "This action cannot be undone.",
    deleteConfirm: "Delete Request", cancel: "Cancel", close: "Close modal",
  },
  mm: {
    visitorModule: "ဧည့်သည်", title: "ဧည့်သည်အတည်ပြုချက်များ", subtitle: "ဧည့်သည်ဝင်ရောက်ခွင့် တောင်းဆိုမှုများကို စစ်ဆေးပြီး အတည်ပြုပါ။",
    total: "တောင်းဆိုချက်စုစုပေါင်း", pending: "စောင့်ဆိုင်းဆဲ", approved: "အတည်ပြုပြီး", rejected: "ပယ်ချပြီး",
    entries: "ခု", table: "အတည်ပြုရန် တောင်းဆိုချက်များ", tableCompact: "တောင်းဆိုချက်များ", searchLabel: "တောင်းဆိုချက်ရှာရန်", searchPlaceholder: "နံပါတ် သို့မဟုတ် ဧည့်သည်အမည်ဖြင့်ရှာပါ",
    searchButton: "ရှာဖွေရန်", searchActive: "ရှာဖွေမှု ရှိနေသည်", clearSearch: "ရှာဖွေမှု ရှင်းရန်",
    filterButton: "စစ်ထုတ်ရန်", filterActive: "စစ်ထုတ်မှု ရှိနေသည်", unit: "အိမ်ရှင်ယူနစ်", allUnits: "ယူနစ်အားလုံး", status: "အခြေအနေ", allStatuses: "အခြေအနေအားလုံး",
    reset: "ပြန်စရန်", resetFilters: "စစ်ထုတ်မှုနှင့် ရှာဖွေမှု ပြန်စရန်", sortBy: "စီရန်", sortDirection: "စီစဉ်ပုံ", sortAscending: "ငယ်စဉ်ကြီးလိုက် စီရန်", sortDescending: "ကြီးစဉ်ငယ်လိုက် စီရန်",
    serial: "စဉ်", code: "တောင်းဆိုချက် ID", visitor: "ဧည့်သည်", host: "အိမ်ရှင်", gate: "ဝင်ပေါက်", requested: "တောင်းဆိုချိန်", actions: "လုပ်ဆောင်ချက်များ",
    review: "တောင်းဆိုချက်ကြည့်ရန်", remove: "တောင်းဆိုချက်ဖျက်ရန်", loading: "တောင်းဆိုချက်များ ရယူနေသည်…",
    failed: "တောင်းဆိုချက်များ ရယူ၍မရပါ။", summaryFailed: "အရေအတွက်များ ရယူ၍မရပါ။", retry: "ထပ်စမ်းရန်",
    empty: "တောင်းဆိုချက် မရှိသေးပါ။", noMatch: "ကိုက်ညီသော တောင်းဆိုချက် မရှိပါ။", limited: "ပထမဆုံး မှတ်တမ်း ၅,၀၀၀",
    pagination: "စာမျက်နှာများ", previousPage: "ယခင်စာမျက်နှာ", nextPage: "နောက်စာမျက်နှာ", pageNumber: (page: number) => `စာမျက်နှာ ${page}`,
    showing: (first: number, last: number, total: number) => `${total} ခုအနက် ${first} မှ ${last} အထိ`,
    deleteTitle: "တောင်းဆိုချက် ဖျက်ရန်", deleteSubtitle: "မဖျက်မီ တောင်းဆိုချက်ကို စစ်ဆေးပါ။",
    deleteMessage: "ဤအတည်ပြုရန် တောင်းဆိုချက်ကို ဖျက်မှာ သေချာပါသလား။", deleteWarning: "ဖျက်ပြီးပါက ပြန်လည်ရယူ၍ မရပါ။",
    deleteConfirm: "တောင်းဆိုချက် ဖျက်ရန်", cancel: "မလုပ်တော့ပါ", close: "ပိတ်ရန်",
  },
} as const;

const value = (item: unknown) => detailText(item) ?? "—";
const initials = (name: string) => name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0] ?? "").join("").toLocaleUpperCase() || "?";

export function ApprovalList() {
  const { lang } = useTranslation();
  const t = labels[lang === "mm" ? "mm" : "en"];
  const searchParams = useSearchParams();
  const router = useRouter();
  const initial = useMemo(() => parseApprovalListParams((key) => searchParams.get(key)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [status, setStatus] = useState<ApprovalStatusFilter>(initial.status);
  const [sort, setSort] = useState<ApprovalSortKey | null>(initial.sort);
  const [direction, setDirection] = useState<"asc" | "desc">(initial.dir);
  const [page, setPage] = useState(initial.page);
  const dateRange = useListDateRange(setPage);
  const [unit, setUnit] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [contextReady, setContextReady] = useState(false);
  const { searchOpen, setSearchOpen, filterOpen, setFilterOpen } = useTablePanels();
  const [deleteRow, setDeleteRow] = useState<ResourceRow | null>(null);
  const deleting = useRef(false);
  const focusAfterDelete = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const metadata = useMenuMetadata("visitor-approvals");
  const { remove } = useResourceMutations("visitor-approvals");
  const summary = useQuery({
    queryKey: ["menu-summary", "/api/resources/visitor-approvals/summary"],
    queryFn: () => api<DashboardSummary>("/api/resources/visitor-approvals/summary"),
    staleTime: 30_000,
  });
  const visibility = useTableColumnVisibility("visitors.approval.requests", columnKeys, true);
  const context: ApprovalListContext = useMemo(() => ({ status, sort, dir: direction, page, unit, search }), [status, sort, direction, page, unit, search]);
  const pageSize = DEFAULT_PAGE_SIZE;

  useEffect(() => {
    const stored = loadApprovalReturnContext();
    if (stored && buildApprovalListHref(stored) === buildApprovalListHref(initial)) {
      setUnit(stored.unit);
      setSearch(stored.search);
    }
    setContextReady(true);
  }, [initial]);

  useEffect(() => {
    if (!contextReady) return;
    saveApprovalReturnContext(context);
    const href = buildApprovalListHref(context);
    if ((href.split("?")[1] ?? "") !== searchParams.toString()) router.replace(href, { scroll: false });
  }, [context, contextReady, router, searchParams]);

  useEffect(() => {
    if (visibility.ready && sort && visibility.hidden.includes(sort)) { setSort(null); setPage(1); }
  }, [visibility.ready, visibility.hidden, sort]);

  const pageData = useMenuPage("visitor-approvals", { page, search, start: dateRange.startDate, end: dateRange.endDate,
    sort: sort ? { key: sort, direction } : null, filters: { unit, status } }, contextReady);
  const filtered = pageData.rows;
  const totalPages = Math.max(1, Math.ceil(pageData.total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const listLoading = pageData.isLoading || metadata.isLoading;
  const listError = pageData.isError || metadata.isError;
  useEffect(() => {
    if (contextReady && !listLoading && !listError && page > totalPages) setPage(totalPages);
  }, [contextReady, listLoading, listError, page, totalPages]);
  const visible = contextReady && !listError ? filtered : [];
  const first = pageData.total ? (currentPage - 1) * pageSize + 1 : 0;
  const last = Math.min(currentPage * pageSize, pageData.total);
  const hasSelectFilters = dateRange.active || Boolean(unit) || status !== "All";
  const hasFilters = Boolean(search.trim()) || hasSelectFilters;
  const hostOptions = Array.from(new Set(metadata.rows.flatMap((row) => {
    const host = detailText(row.hostUnit);
    return host ? [host] : [];
  }))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
  const resetFilters = () => { dateRange.reset(); setSearch(""); setUnit(null); setStatus("All"); setSort(null); setDirection("asc"); setPage(1); };
  const changeSort = (key: string) => {
    const next = key as ApprovalSortKey;
    if (sort === next) setDirection((current) => current === "asc" ? "desc" : "asc");
    else { setSort(next); setDirection("asc"); }
    setPage(1);
  };
  const saveContext = () => saveApprovalReturnContext(context);
  const confirmDelete = async () => {
    if (!deleteRow || deleting.current) return;
    deleting.current = true;
    try {
      await remove.mutateAsync(deleteRow.id);
      focusAfterDelete.current = true;
      setDeleteRow(null);
    } catch { /* The resource mutation reports the error. */ }
    finally { deleting.current = false; }
  };
  const avatar = (row: ResourceRow) => <span className={styles.avatar} aria-hidden="true">{initials(value(row.visitor))}</span>;
  const person = (row: ResourceRow) => <div className={styles.person}>{avatar(row)}<div className={styles.personDetails}><strong title={value(row.visitor)}>{value(row.visitor)}</strong></div></div>;
  const host = (row: ResourceRow) => {
    const unitNumber = detailText(row.hostUnit);
    const href = hostUnitDetailHref(unitNumber, row._raw?.hostUnitId);
    if (!unitNumber) return <span className={styles.muted}>—</span>;
    return href ? <Link className={`${styles.mono} ${styles.hostValue} ${styles.hostLink}`} href={href}>{unitNumber}</Link> : <span className={`${styles.mono} ${styles.hostValue}`}>{unitNumber}</span>;
  };
  const actions = (row: ResourceRow) => <div className={styles.actions}>
    <ActionIcon component={Link} href={`/dashboard/visitors/approval/${encodeURIComponent(row.id)}`} onClick={saveContext} variant="light" className={`${styles.action} ${styles.viewAction}`} aria-label={`${t.review}: ${value(row.code)}`} title={`${t.review}: ${value(row.code)}`}><IconEye size={16} /></ActionIcon>
    <ActionIcon data-page-action="delete" type="button" onClick={() => { saveContext(); setDeleteRow(row); }} variant="light" className={`${styles.action} ${styles.deleteAction}`} aria-label={`${t.remove}: ${value(row.code)}`} title={`${t.remove}: ${value(row.code)}`}><IconTrash size={16} /></ActionIcon>
  </div>;
  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: t.code, sortKey: "code", render: (row) => <span className={styles.mono}>{value(row.code)}</span> },
    { key: "visitor", label: t.visitor, sortKey: "visitor", render: person },
    { key: "hostUnit", label: t.host, sortKey: "hostUnit", render: host },
    { key: "gate", label: t.gate, sortKey: "gate", render: (row) => value(row.gate) },
    { key: "requestedAt", label: t.requested, sortKey: "requestedAt", render: (row) => <span className={`${styles.mono} ${styles.muted} ${styles.nowrap}`}>{value(row.requestedAt)}</span> },
    { key: "status", label: t.status, sortKey: "status", render: (row) => <ListStatusBadge status={value(row.status)}>{approvalStatusLabel(value(row.status), lang)}</ListStatusBadge> },
    { key: "actions", label: t.actions, align: "right", render: actions },
  ];
  const serialNumber = { label: t.serial };
  const visibilityLabels = lang === "mm"
    ? { button: "ကော်လံများ", title: "ပြသမည့် ကော်လံများ", showAll: "အားလုံးပြရန်", storageError: "ကော်လံရွေးချယ်မှုကို ဤ browser တွင် မသိမ်းနိုင်ပါ။", minimumOne: "အချက်အလက် ကော်လံ အနည်းဆုံးတစ်ခု ပြထားရပါမည်။" }
    : { button: "Columns", title: "Show columns", showAll: "Show all", storageError: "Column preferences could not be saved in this browser.", minimumOne: "Keep at least one data column visible." };
  const countStatus = (name: string) => summary.data?.statuses.find((entry) => entry.name === name)?.value ?? 0;
  const cards = [
    { metric: "records", label: t.total, count: summary.data?.total, tone: "neutral" },
    { metric: "Pending", label: t.pending, count: summary.data ? countStatus("Pending") : undefined, tone: "warning" },
    { metric: "Approved", label: t.approved, count: summary.data ? countStatus("Approved") : undefined, tone: "success" },
    { metric: "Rejected", label: t.rejected, count: summary.data ? countStatus("Rejected") : undefined, tone: "error" },
  ];
  const message = !contextReady || (pageData.isLoading || metadata.isLoading) ? t.loading : (pageData.isError || metadata.isError) ? <>{t.failed} <UnstyledButton className={styles.retry} onClick={() => void Promise.all([pageData.refetch(), metadata.refetch()])}>{t.retry}</UnstyledButton></> : !pageData.total ? hasFilters ? t.noMatch : t.empty : undefined;

  return <div className={`${styles.page} ${approvalStyles.page}`} lang={lang === "mm" ? "my" : "en"}>
    <section className={styles.hero} aria-labelledby="approval-list-title">
      <VisitorBreadcrumb items={[{ label: t.visitorModule, href: "/dashboard/overview/visitors" }, { label: t.title }]} />
      <div className={`${styles.heading} ${approvalStyles.heading}`}>
        <div><h1 id="approval-list-title">{t.title}</h1><p>{t.subtitle}</p></div>
      </div>
      <StatisticCards cards={cards.map(card => ({ metric: card.metric, label: card.label, value: card.count?.toLocaleString() ?? "—", note: card.count === undefined ? "—" : `${card.count} ${t.entries}`, tone: card.tone }))} />
      {summary.isError && <div className={styles.summaryError} role="alert">{t.summaryFailed} <UnstyledButton className={styles.retry} onClick={() => void summary.refetch()}>{t.retry}</UnstyledButton></div>}
    </section>

    <ExportSelectionProvider><section className={styles.directory} aria-labelledby="approval-table-title">
      <div className={styles.directoryHeader}>
        <h2 id="approval-table-title" title={t.table} aria-label={t.table}>{lang === "mm" ? <><span className={styles.fullTableTitle}>{t.table}</span><span className={styles.compactTableTitle}>{t.tableCompact}</span></> : t.table}</h2>
        <div className={styles.toolbarActions}>
          <ListExportButtons title={t.table} disabled={!visibility.ready} hidden={columns.flatMap((c, i) => visibility.isVisible(c.key) ? [] : [i + 1])}
            source={{ rows: pageData.exportRows, columns: ["code", "visitor", "hostUnit", "gate", "requestedAt", "status"] }} />
          <ActionIcon type="button" variant="subtle" className={styles.toolButton} aria-label={hasSelectFilters ? t.filterActive : t.filterButton} title={hasSelectFilters ? t.filterActive : t.filterButton}
            aria-expanded={filterOpen} aria-controls="approval-filters" data-open={filterOpen || undefined} data-active={hasSelectFilters || undefined} onClick={() => setFilterOpen((open) => !open)}><IconFilter size={18} aria-hidden="true" /></ActionIcon>
          <ActionIcon ref={searchButtonRef} type="button" variant="subtle" className={styles.toolButton} aria-label={search.trim() ? t.searchActive : t.searchButton} title={search.trim() ? t.searchActive : t.searchButton}
            aria-expanded={searchOpen} aria-controls="approval-search" data-open={searchOpen || undefined} data-active={Boolean(search.trim()) || undefined} onClick={() => { setSearchOpen(!searchOpen); if (!searchOpen) requestAnimationFrame(() => searchRef.current?.focus()); }}><IconSearch size={18} aria-hidden="true" /></ActionIcon>
          <DataTableColumnVisibilityControl columns={columns} serialNumber={serialNumber} visibility={visibility} labels={visibilityLabels} iconOnly className={styles.toolButton} />
        </div>
      </div>
      {visibility.storageError && <div className={styles.storageMessage} role="status">{visibilityLabels.storageError}</div>}
      <div id="approval-search" className={styles.searchPanel} hidden={!searchOpen}>
        <TextInput ref={searchRef} label={t.searchLabel} aria-label={t.searchLabel} placeholder={t.searchPlaceholder} type="search" leftSection={<IconSearch size={18} />} leftSectionWidth={36}
          rightSection={search ? <ActionIcon type="button" variant="subtle" color="gray" aria-label={t.clearSearch} title={t.clearSearch} onClick={() => { setSearch(""); setPage(1); searchRef.current?.focus(); }}><IconX size={16} aria-hidden="true" /></ActionIcon> : undefined}
          rightSectionPointerEvents={search ? "all" : "none"} classNames={{ label: styles.inputLabel, input: styles.filterInput, section: styles.inputSection }}
          value={search} onChange={(event) => { setSearch(event.currentTarget.value); setPage(1); }} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); setSearchOpen(false); searchButtonRef.current?.focus(); } }} />
      </div>
      <div id="approval-filters" className={`${styles.filterPanel} ${approvalStyles.filterPanel}`} hidden={!filterOpen}>
        <Select label={t.unit} aria-label={t.unit} placeholder={t.allUnits} value={unit} onChange={(next) => { setUnit(next); setPage(1); }} data={hostOptions} searchable clearable
          classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }} />
        <Select label={t.status} aria-label={t.status} placeholder={t.allStatuses} value={status === "All" ? null : status}
          onChange={(next) => { setStatus((next as ApprovalStatusFilter) ?? "All"); setPage(1); }} data={APPROVAL_STATUSES.map((entry) => ({ value: entry, label: approvalStatusLabel(entry, lang) }))} clearable
          classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }} />
        <ListDateFields range={dateRange} classNames={{ label: styles.inputLabel, input: styles.filterInput, placeholder: styles.datePlaceholder }} />
        <div className={styles.mobileSort} lang={lang === "mm" ? "my" : "en"}>
          <Select label={t.sortBy} aria-label={t.sortBy} placeholder={t.sortBy} className={styles.mobileSortSelect}
            classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }} value={sort}
            onChange={(key) => { setSort(key as ApprovalSortKey | null); setDirection("asc"); setPage(1); }}
            data={columns.flatMap((column) => visibility.isVisible(column.key) && column.sortKey && typeof column.label === "string" ? [{ value: column.sortKey, label: column.label }] : [])} clearable />
          <ActionIcon type="button" variant="default" className={styles.mobileSortDirection} disabled={!sort}
            aria-label={!sort ? t.sortDirection : direction === "asc" ? t.sortDescending : t.sortAscending}
            title={!sort ? t.sortDirection : direction === "asc" ? t.sortDescending : t.sortAscending} onClick={() => { if (sort) changeSort(sort); }}>
            {direction === "desc" ? <IconSortDescending size={17} /> : <IconSortAscending size={17} />}
          </ActionIcon>
        </div>
        <Button type="button" variant="default" className={styles.resetButton} leftSection={<IconRefresh size={16} />} aria-label={t.resetFilters} onClick={resetFilters} disabled={!hasFilters && !sort}>{t.reset}</Button>
      </div>
      <ResponsiveDataTable label={t.table} rows={visible} columns={columns} rowKey={(row) => row.id}
        sort={sort ? { key: sort, direction } : null} onSort={changeSort} message={message} visibility={visibility}
        visibilityLabels={visibilityLabels} visibilityControlPlacement="external" serialNumber={serialNumber}
        renderMobileCard={(row, index, isVisible) => {
          const visitorVisible = isVisible("visitor");
          const meta = [isVisible(SERIAL_COLUMN_KEY) ? `#${first + index}` : null, isVisible("code") ? value(row.code) : null].filter((part) => part !== null);
          const details = [isVisible("gate") ? value(row.gate) : null, isVisible("requestedAt") ? value(row.requestedAt) : null].filter((part) => part !== null);
          return <div className={styles.passCard}>
            {(visitorVisible || meta.length > 0 || isVisible("hostUnit") || isVisible("status")) && <div className={styles.cardTop}>
              {(visitorVisible || meta.length > 0 || isVisible("hostUnit")) && <div className={styles.person}>{visitorVisible && avatar(row)}<div className={styles.personDetails}>
                {visitorVisible && <strong title={value(row.visitor)}>{value(row.visitor)}</strong>}
                {meta.length > 0 && <small className={styles.mono}>{meta.join(" · ")}</small>}
                {isVisible("hostUnit") && <small>{t.host}: {host(row)}</small>}
              </div></div>}
              {isVisible("status") && <ListStatusBadge status={value(row.status)}>{approvalStatusLabel(value(row.status), lang)}</ListStatusBadge>}
            </div>}
            {(details.length > 0 || isVisible("actions")) && <div className={[styles.cardBottom, !visitorVisible ? styles.noAvatar : ""].join(" ")}>
              {details.length > 0 && <span className={`${styles.mono} ${styles.muted}`}>{details.join(" · ")}</span>}{isVisible("actions") && actions(row)}
            </div>}
          </div>;
        }}
        footer={<span className={`${styles.resultCount} ${approvalStyles.resultCount}`}>{!contextReady || (pageData.isLoading || metadata.isLoading) || (pageData.isError || metadata.isError) ? "—" : t.showing(first, last, pageData.total)}</span>}
        pagination={{ page: currentPage, pageSize, totalPages, onChange: setPage, label: t.pagination, previousLabel: t.previousPage, nextLabel: t.nextPage, pageLabel: t.pageNumber }} />
    </section></ExportSelectionProvider>
    <ConfirmDeleteModal opened={!!deleteRow} onClose={() => { if (!deleting.current) setDeleteRow(null); }} onConfirm={() => void confirmDelete()}
      title={t.deleteTitle} subtitle={t.deleteSubtitle} message={t.deleteMessage} warning={t.deleteWarning}
      recordCode={detailText(deleteRow?.code)} recordName={detailText(deleteRow?.visitor)} confirmLabel={t.deleteConfirm}
      cancelLabel={t.cancel} closeLabel={t.close} lang={lang === "mm" ? "my" : "en"} loading={remove.isPending}
      onExitTransitionEnd={() => { if (focusAfterDelete.current) { focusAfterDelete.current = false; searchButtonRef.current?.focus(); } }} />
  </div>;
}
