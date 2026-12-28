"use client";

import { useTablePanels } from "@/components/admin-ui/use-table-panels";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { useMenuMetadata, useMenuPage } from "@/lib/client/menu-page";


import { ListStatusBadge } from "@/components/admin-ui/list-status-badge";
import { ExportSelectionProvider } from "@/components/crud/export-selection";
import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ListExportButtons } from "@/components/crud/list-export-buttons";


import { ActionIcon, Button, Select, TextInput, UnstyledButton } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useQuery } from "@tanstack/react-query";
import { IconEdit, IconEye, IconFilter, IconQrcode, IconRefresh, IconSearch, IconSortAscending, IconSortDescending, IconTrash, IconUserPlus, IconX } from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { DataTableColumnVisibilityControl, ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { useTableColumnVisibility } from "@/components/admin-ui/use-table-column-visibility";
import { useCrud } from "@/components/crud/use-crud";
import { ReactivatePassModal, type ReactivatePassValidity } from "@/components/visitor/reactivate-pass-modal";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { VisitorPassQrModal } from "@/components/visitor/visitor-pass-qr-modal";
import { useTranslation } from "@/hooks/useTranslation";
import { detailText, visitorPassValidityLabel } from "@/lib/admin-ui/visitor-pass-detail";
import { SERIAL_COLUMN_KEY } from "@/lib/admin-ui/table-column-visibility";
import { hostUnitDetailHref, migrateVisitorRegistrationColumns, migrateVisitorValidityColumns } from "@/lib/admin-ui/visitor-registration-columns";
import { api } from "@/lib/client/api";
import { useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import { appDayjs } from "@/lib/date-time";
import styles from "./visitor-registration.module.css";

type Summary = { total: number; active: number; singleEntry: number; expired: number };
type Language = "en" | "mm";
const registrationColumns = ["code", "visitor", "host", "type", "validFrom", "validTo", "status", "actions"] as const;
const sortColumns: Record<string, string> = { code: "code", visitor: "visitor", hostUnit: "host", type: "type", validFrom: "validFrom", validTo: "validTo", status: "status" };
const visibilityMigrations = [
  { previousTableId: "visitors.registration.passes.v2", migrate: migrateVisitorValidityColumns },
  { previousTableId: "visitors.registration.passes", migrate: (raw: string) => migrateVisitorValidityColumns(migrateVisitorRegistrationColumns(raw)) },
] as const;

const words = {
  en: {
    title: "Visitors", subtitle: "Register visitors, manage entry passes, and generate QR codes.",
    create: "Create Visitor", createMobile: "Create", total: "Total Passes", entries: "entries", active: "Active", validQr: "Valid QR",
    singleEntry: "Single Entry", expired: "Expired", searchLabel: "Search Visitor", searchPlaceholder: "Search Pass ID or Visitor",
    searchButton: "Search", searchActive: "Search (active)", clearSearch: "Clear search", filterButton: "Filters", filterActive: "Filters (active)",
    unit: "Host Unit", allUnits: "All Units", type: "Pass Type", allTypes: "All Types", status: "Status", allStatuses: "All Status",
    reset: "Reset", resetFilters: "Reset filters and search", serial: "No.", passId: "Pass ID", visitor: "Visitor", fromDate: "Start Date & Time", toDate: "End Date & Time", actions: "Actions",
    sortBy: "Sort by", sortDirection: "Sort direction", sortAscending: "Sort ascending", sortDescending: "Sort descending",
    registered: "Registered Passes", registeredCompact: "Registered Passes", host: "Host", from: "From", to: "To", viewQr: "View QR code", view: "View pass", edit: "Edit pass", remove: "Delete pass",
    loading: "Loading visitor passes…", empty: "No visitor passes yet.", noMatch: "No passes match these filters.",
    failed: "Visitor passes could not be loaded.", summaryFailed: "Pass totals could not be loaded.", retry: "Try again",
    pagination: "Pagination", previousPage: "Previous page", nextPage: "Next page", pageNumber: (page: number) => `Page ${page}`,
    showing: (start: number, end: number, total: number) => `Showing ${start} to ${end} of ${total} entries`,
    limited: "First 5,000 records", reactivated: "The pass has been reactivated.",
    reactivateFailed: "The pass could not be reactivated. Please check its validity.",
    deleteTitle: "Delete Visitor Pass", deleteSubtitle: "Confirm the pass before deleting.",
    deleteMessage: "Are you sure you want to delete this visitor pass?", deleteWarning: "This action cannot be undone.",
    deleteConfirm: "Delete Pass", cancel: "Cancel", closeModal: "Close modal",
    statusLabels: { Active: "Active", Expired: "Expired", Revoked: "Revoked", Pending: "Pending" },
  },
  mm: {
    title: "ဧည့်သည်များ", subtitle: "ဧည့်သည်များ မှတ်ပုံတင်ခြင်း၊ ဝင်ခွင့်ကတ်များ စီမံခြင်းနှင့် QR ကုဒ်များ ထုတ်ပေးခြင်း။",
    create: "ဧည့်သည်ထည့်ရန်", createMobile: "ထည့်ရန်", total: "ကတ်စုစုပေါင်း", entries: "ခု", active: "အသုံးပြုဆဲ", validQr: "သက်တမ်းရှိ QR",
    singleEntry: "တစ်ကြိမ်ဝင်ခွင့်", expired: "သက်တမ်းကုန်", searchLabel: "ဧည့်သည်ရှာရန်", searchPlaceholder: "ကတ်နံပါတ် သို့မဟုတ် ဧည့်သည်အမည်",
    searchButton: "ရှာဖွေရန်", searchActive: "ရှာဖွေမှု ရှိနေသည်", clearSearch: "ရှာဖွေမှု ရှင်းရန်", filterButton: "စစ်ထုတ်ရန်", filterActive: "စစ်ထုတ်မှု ရှိနေသည်",
    unit: "အိမ်ရှင်အခန်း", allUnits: "အခန်းအားလုံး", type: "ကတ်အမျိုးအစား", allTypes: "အမျိုးအစားအားလုံး", status: "အခြေအနေ", allStatuses: "အခြေအနေအားလုံး",
    reset: "ပြန်စရန်", resetFilters: "စစ်ထုတ်မှုနှင့် ရှာဖွေမှု ပြန်စရန်", serial: "စဉ်", passId: "ကတ်နံပါတ်", visitor: "ဧည့်သည်", fromDate: "စတင်ရက်နှင့် အချိန်", toDate: "ကုန်ဆုံးရက်နှင့် အချိန်", actions: "လုပ်ဆောင်ချက်များ",
    sortBy: "စီရန်", sortDirection: "စီစဉ်ပုံ", sortAscending: "ငယ်စဉ်ကြီးလိုက် စီရန်", sortDescending: "ကြီးစဉ်ငယ်လိုက် စီရန်",
    registered: "မှတ်ပုံတင်ထားသောကတ်များ", registeredCompact: "ဧည့်သည်ကတ်များ", host: "အိမ်ရှင်", from: "မှ", to: "အထိ", viewQr: "QR ကုဒ်ကြည့်ရန်", view: "ကတ်ကြည့်ရန်", edit: "ကတ်ပြင်ရန်", remove: "ကတ်ဖျက်ရန်",
    loading: "ဧည့်သည်ဝင်ခွင့်ကတ်များ ရယူနေသည်…", empty: "ဧည့်သည်ဝင်ခွင့်ကတ် မရှိသေးပါ။", noMatch: "ကိုက်ညီသော ဝင်ခွင့်ကတ် မရှိပါ။",
    failed: "ဝင်ခွင့်ကတ်များ ရယူ၍မရပါ။", summaryFailed: "ကတ်အရေအတွက်များ ရယူ၍မရပါ။", retry: "ထပ်စမ်းရန်",
    pagination: "စာမျက်နှာများ", previousPage: "ယခင်စာမျက်နှာ", nextPage: "နောက်စာမျက်နှာ", pageNumber: (page: number) => `စာမျက်နှာ ${page}`,
    showing: (start: number, end: number, total: number) => `${total} ခုအနက် ${start} မှ ${end} အထိ`,
    limited: "ပထမဆုံး မှတ်တမ်း ၅,၀၀၀", reactivated: "ဝင်ခွင့်ပြန်ဖွင့်ပြီးပါပြီ။",
    reactivateFailed: "ဝင်ခွင့်ပြန်ဖွင့်၍မရပါ။ သက်တမ်းကို စစ်ဆေးပါ။",
    deleteTitle: "ဧည့်သည်ဝင်ခွင့် ဖျက်ရန်", deleteSubtitle: "မဖျက်မီ ဝင်ခွင့်အချက်အလက်ကို စစ်ဆေးပါ။",
    deleteMessage: "ဤဧည့်သည်ဝင်ခွင့်ကို ဖျက်မှာ သေချာပါသလား။", deleteWarning: "ဖျက်ပြီးပါက ပြန်လည်ရယူ၍ မရနိုင်ပါ။",
    deleteConfirm: "ဝင်ခွင့်ဖျက်ရန်", cancel: "မလုပ်တော့ပါ", closeModal: "ပိတ်ရန်",
    statusLabels: { Active: "အသုံးပြုဆဲ", Expired: "သက်တမ်းကုန်", Revoked: "ရုပ်သိမ်းပြီး", Pending: "စောင့်ဆိုင်းဆဲ" },
  },
} as const;

const value = (item: unknown) => item == null || item === "" ? "—" : String(item);
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

function PassStatus({ status, lang }: { status: string; lang: Language }) {
  const labels: Record<string, string> = words[lang].statusLabels;
  return <ListStatusBadge status={status}>{labels[status] ?? status}</ListStatusBadge>;
}

function PassActions({ row, lang, onQr, onDelete }: {
  row: ResourceRow; lang: Language; onQr: (row: ResourceRow) => void; onDelete: (row: ResourceRow) => void;
}) {
  const t = words[lang];
  const identity = value(row.code);
  return <div className={styles.actions}>
    <ActionIcon type="button" variant="light" className={`${styles.action} ${styles.qrAction}`} title={`${t.viewQr}: ${identity}`} aria-label={`${t.viewQr}: ${identity}`} onClick={() => onQr(row)}><IconQrcode size={16} /></ActionIcon>
    <ActionIcon component={Link} href={`/dashboard/visitors/registration/${row.id}`} variant="light" className={`${styles.action} ${styles.viewAction}`} title={`${t.view}: ${identity}`} aria-label={`${t.view}: ${identity}`}><IconEye size={16} /></ActionIcon>
    <ActionIcon data-page-action="edit" component={Link} href={`/dashboard/visitors/registration/${encodeURIComponent(row.id)}/edit`} variant="light" className={`${styles.action} ${styles.editAction}`} title={`${t.edit}: ${identity}`} aria-label={`${t.edit}: ${identity}`}><IconEdit size={16} /></ActionIcon>
    <ActionIcon data-page-action="delete" type="button" variant="light" className={`${styles.action} ${styles.deleteAction}`} title={`${t.remove}: ${identity}`} aria-label={`${t.remove}: ${identity}`} onClick={() => onDelete(row)}><IconTrash size={16} /></ActionIcon>
  </div>;
}

export function VisitorRegistration({ initialStatus }: { initialStatus: "Active" | null }) {
  const { lang } = useTranslation();
  const t = words[lang];
  const crud = useCrud("visitor-passes", undefined, false);
  const metadata = useMenuMetadata("visitor-passes");
  const { update, remove } = useResourceMutations("visitor-passes");
  const summary = useQuery({ queryKey: ["visitor-registration", "summary"], queryFn: () => api<Summary>("/api/visitor-dashboard/registration"), staleTime: 30_000 });
  const [search, setSearch] = useState("");
  const { searchOpen, setSearchOpen, filterOpen, setFilterOpen } = useTablePanels();
  const searchRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const [passId, setPassId] = useState("");
  const [unit, setUnit] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(initialStatus);
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const visibility = useTableColumnVisibility("visitors.registration.passes.v3", registrationColumns, true, visibilityMigrations);
  const [page, setPage] = useState(1);
  const dateRange = useListDateRange(setPage);
  const [qrRow, setQrRow] = useState<ResourceRow | null>(null);
  const [reactivating, setReactivating] = useState(false);
  const [deleteRow, setDeleteRow] = useState<ResourceRow | null>(null);
  const deletingRef = useRef(false);
  const pageSize = DEFAULT_PAGE_SIZE;

  useEffect(() => {
    if (visibility.ready && sort && visibility.hidden.includes(sortColumns[sort.key])) {
      setSort(null);
      setPage(1);
    }
  }, [visibility.ready, visibility.hidden, sort]);

  const options = (key: string) => Array.from(new Set(metadata.rows.map((row) => value(row[key])).filter((item) => item !== "—" && item !== "-"))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const pageData = useMenuPage("visitor-passes", { page, search, start: dateRange.startDate, end: dateRange.endDate,
    sort, filters: { code: passId.trim(), hostUnit: unit, type, status } });
  const filtered = pageData.rows;
  const totalPages = Math.max(1, Math.ceil(pageData.total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered;
  const first = pageData.total ? (currentPage - 1) * pageSize + 1 : 0;
  const last = Math.min(currentPage * pageSize, pageData.total);
  const hasSelectFilters = dateRange.active || Boolean(passId.trim() || unit || type || status);
  const hasFilters = Boolean(search.trim()) || hasSelectFilters;
  const resetFilters = () => { dateRange.reset(); setSearch(""); setPassId(""); setUnit(null); setType(null); setStatus(null); setPage(1); };
  const changeSort = (key: string) => { setSort((current) => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" })); setPage(1); };
  const saveQrPass = async (id: string, values: Record<string, unknown>) => {
    const saved = await update.mutateAsync({ id, values });
    setQrRow((current) => current?.id === id ? saved : current);
    if (saved.status !== "Active") throw new Error(t.reactivateFailed);
    notifications.show({ color: "green", message: t.reactivated });
  };
  const reactivateQrPass = () => {
    if (!qrRow || update.isPending) return;
    const now = Date.now();
    const from = detailText(qrRow._raw?.validFrom);
    const to = detailText(qrRow._raw?.validTo);
    if (from && to && +appDayjs(from) <= now && +appDayjs(to) > now) {
      void saveQrPass(qrRow.id, { status: "Active" }).catch((error: unknown) => {
        notifications.show({ color: "red", message: error instanceof Error ? error.message : t.reactivateFailed });
      });
    } else {
      setReactivating(true);
    }
  };
  const submitQrReactivation = async (validity: ReactivatePassValidity) => {
    if (!qrRow) throw new Error(t.reactivateFailed);
    await saveQrPass(qrRow.id, { status: "Active", ...validity });
  };
  const closeDelete = () => {
    if (!deletingRef.current) setDeleteRow(null);
  };
  const confirmDelete = async () => {
    if (!deleteRow || deletingRef.current) return;
    deletingRef.current = true;
    try {
      await remove.mutateAsync(deleteRow.id);
      setDeleteRow(null);
    } catch {
      // The resource mutation displays the error notification.
    } finally {
      deletingRef.current = false;
    }
  };
  const actions = (row: ResourceRow) => <PassActions row={row} lang={lang} onQr={setQrRow} onDelete={setDeleteRow} />;
  const avatar = (row: ResourceRow) => <span className={`${styles.avatar} ${metadata.rows.findIndex((item) => item.id === row.id) % 2 ? styles.avatarNeutral : ""}`} aria-hidden="true">{initials(value(row.visitor))}</span>;
  const person = (row: ResourceRow) => <div className={styles.person}>{avatar(row)}<div className={styles.personDetails}><strong title={value(row.visitor)}>{value(row.visitor)}</strong></div></div>;
  const host = (row: ResourceRow) => {
    const unit = detailText(row.hostUnit);
    const href = hostUnitDetailHref(unit, row._raw?.hostUnitId);
    if (!unit) return <span className={styles.muted}>—</span>;
    return href
      ? <Link className={`${styles.mono} ${styles.hostValue} ${styles.hostLink}`} href={href}>{unit}</Link>
      : <span className={`${styles.mono} ${styles.hostValue}`}>{unit}</span>;
  };

  const columns: DataTableColumn<ResourceRow>[] = [
    { key: "code", label: t.passId, sortKey: "code", render: (row) => <span className={styles.mono}>{value(row.code)}</span> },
    { key: "visitor", label: t.visitor, sortKey: "visitor", render: person },
    { key: "host", label: t.host, sortKey: "hostUnit", render: host },
    { key: "type", label: t.type, sortKey: "type", render: (row) => <span className={styles.nowrap}>{value(row.type)}</span> },
    { key: "validFrom", label: t.fromDate, sortKey: "validFrom", render: (row) => <span className={`${styles.mono} ${styles.muted}`}>{value(visitorPassValidityLabel(row, "validFrom"))}</span> },
    { key: "validTo", label: t.toDate, sortKey: "validTo", render: (row) => <span className={`${styles.mono} ${styles.muted}`}>{value(visitorPassValidityLabel(row, "validTo"))}</span> },
    { key: "status", label: t.status, sortKey: "status", render: (row) => <PassStatus status={value(row.status)} lang={lang} /> },
    { key: "actions", label: t.actions, align: "right", render: actions },
  ];
  const serialNumber = { label: t.serial };
  const visibilityLabels = lang === "mm"
    ? { button: "ကော်လံများ", title: "ပြသမည့် ကော်လံများ", showAll: "အားလုံးပြရန်", storageError: "ကော်လံရွေးချယ်မှုကို ဤ browser တွင် မသိမ်းနိုင်ပါ။", minimumOne: "အချက်အလက် ကော်လံ အနည်းဆုံးတစ်ခု ပြထားရပါမည်။" }
    : { button: "Columns", title: "Show columns", showAll: "Show all", storageError: "Column preferences could not be saved in this browser.", minimumOne: "Keep at least one data column visible." };
  const cards = [
    { metric: "passes", label: t.total, count: summary.data?.total, note: summary.data ? `${summary.data.total} ${t.entries}` : "—", tone: "neutral" },
    { metric: "Active", label: t.active, count: summary.data?.active, note: t.validQr, tone: "success" },
    { metric: "entry", label: t.singleEntry, count: summary.data?.singleEntry, note: summary.data ? `${summary.data.total ? Math.round(summary.data.singleEntry / summary.data.total * 100) : 0}%` : "—", tone: "info" },
    { metric: "Expired", label: t.expired, count: summary.data?.expired, note: summary.data ? `${summary.data.expired} ${t.expired.toLowerCase()}` : "—", tone: "error" },
  ];
  const message = (pageData.isLoading || metadata.isLoading) ? t.loading : (pageData.error || metadata.error) ? <>{t.failed} <UnstyledButton className={styles.retry} onClick={() => void Promise.all([pageData.refetch(), metadata.refetch()])}>{t.retry}</UnstyledButton></> : !pageData.total ? hasFilters ? t.noMatch : t.empty : undefined;

  return <div className={styles.page} lang={lang === "mm" ? "my" : "en"}>
    <section className={styles.hero} aria-labelledby="registration-title">
      <VisitorBreadcrumb items={[{ label: lang === "mm" ? "ဧည့်သည်" : "Visitor", href: "/dashboard/overview/visitors" }, { label: t.title }]} />
      <div className={styles.heading}>
        <div><h1 id="registration-title">{t.title}</h1><p>{t.subtitle}</p></div>
        <Button data-page-action="create" component={Link} href="/dashboard/visitors/registration/create" className={styles.createButton} leftSection={<IconUserPlus size={18} />}><span className={styles.desktopCreate}>{t.create}</span><span className={styles.mobileCreate}>{t.createMobile}</span></Button>
      </div>
      <StatisticCards cards={cards.map(card => ({ metric: card.metric, label: card.label, value: card.count?.toLocaleString() ?? "—", note: card.note, tone: card.tone }))} />
      {summary.isError && <div className={styles.summaryError} role="alert">{t.summaryFailed} <UnstyledButton className={styles.retry} onClick={() => void summary.refetch()}>{t.retry}</UnstyledButton></div>}
    </section>

    <ExportSelectionProvider><section className={styles.directory} aria-labelledby="registration-table-title">
      <div className={styles.directoryHeader}>
        <h2 id="registration-table-title" title={t.registered} aria-label={t.registered}>{lang === "mm"
          ? <><span className={styles.fullTableTitle}>{t.registered}</span><span className={styles.compactTableTitle}>{t.registeredCompact}</span></>
          : t.registered}</h2>
        <div className={styles.toolbarActions}>
          <ListExportButtons title={t.registered} disabled={!visibility.ready} hidden={columns.flatMap((c, i) => visibility.isVisible(c.key) ? [] : [i + 1])}
            source={{ rows: pageData.exportRows, columns: ["code", "visitor", "hostUnit", "type", "validFrom", "validTo", "status"] }} />
          <ActionIcon type="button" variant="subtle" className={styles.toolButton} aria-label={hasSelectFilters ? t.filterActive : t.filterButton}
            title={hasSelectFilters ? t.filterActive : t.filterButton} aria-expanded={filterOpen} aria-controls="visitor-registration-filters"
            data-open={filterOpen || undefined} data-active={hasSelectFilters || undefined} onClick={() => setFilterOpen((open) => !open)}>
            <IconFilter size={18} aria-hidden="true" />
          </ActionIcon>
          <ActionIcon ref={searchButtonRef} type="button" variant="subtle" className={styles.toolButton} aria-label={search.trim() ? t.searchActive : t.searchButton}
            title={search.trim() ? t.searchActive : t.searchButton} aria-expanded={searchOpen} aria-controls="visitor-registration-search"
            data-open={searchOpen || undefined} data-active={Boolean(search.trim()) || undefined} onClick={() => {
              setSearchOpen(!searchOpen);
              if (!searchOpen) requestAnimationFrame(() => searchRef.current?.focus());
            }}>
            <IconSearch size={18} aria-hidden="true" />
          </ActionIcon>
          <DataTableColumnVisibilityControl columns={columns} serialNumber={serialNumber} visibility={visibility} labels={visibilityLabels} iconOnly className={styles.toolButton} />
        </div>
      </div>
      {visibility.storageError && <div className={styles.storageMessage} role="status">{visibilityLabels.storageError}</div>}
      <div id="visitor-registration-search" className={styles.searchPanel} hidden={!searchOpen}>
        <TextInput ref={searchRef} label={t.searchLabel} aria-label={t.searchLabel} placeholder={t.searchPlaceholder} type="search" leftSection={<IconSearch size={18} />} leftSectionWidth={36}
          rightSection={search ? <ActionIcon type="button" variant="subtle" color="gray" aria-label={t.clearSearch} title={t.clearSearch} onClick={() => { setSearch(""); setPage(1); searchRef.current?.focus(); }}><IconX size={16} aria-hidden="true" /></ActionIcon> : undefined}
          rightSectionPointerEvents={search ? "all" : "none"} classNames={{ label: styles.inputLabel, input: styles.filterInput, section: styles.inputSection }}
          value={search} onChange={(event) => { setSearch(event.currentTarget.value); setPage(1); }}
          onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); setSearchOpen(false); searchButtonRef.current?.focus(); } }} />
      </div>
      <div id="visitor-registration-filters" className={`${styles.filterPanel} ${styles.passFilters}`} hidden={!filterOpen}>
        <TextInput label={t.passId} placeholder="VP-021" classNames={{ label: styles.inputLabel, input: styles.filterInput }}
          value={passId} onChange={event => { setPassId(event.currentTarget.value); setPage(1); }} />
        <Select label={t.unit} aria-label={t.unit} placeholder={t.allUnits} className={styles.unitFilter} classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
          value={unit} onChange={(next) => { setUnit(next); setPage(1); }} data={options("hostUnit")} searchable clearable />
        <Select label={t.type} aria-label={t.type} placeholder={t.allTypes} className={styles.typeFilter} classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
          value={type} onChange={(next) => { setType(next); setPage(1); }} data={Array.from(new Set(["Single Entry", "Multiple Entry", ...options("type")]))} clearable />
        <Select label={t.status} aria-label={t.status} placeholder={t.allStatuses} className={styles.statusSelect} classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
          value={status} onChange={(next) => { setStatus(next); setPage(1); }} data={Array.from(new Set(["Active", "Expired", "Revoked", ...options("status")])).map((item) => ({ value: item, label: (t.statusLabels as Record<string, string>)[item] ?? item }))} clearable />
        <ListDateFields range={dateRange} classNames={{ label: styles.inputLabel, input: styles.filterInput, placeholder: styles.datePlaceholder }} />
        <div className={styles.mobileSort} lang={lang === "mm" ? "my" : "en"}>
          <Select label={t.sortBy} aria-label={t.sortBy} placeholder={t.sortBy} className={styles.mobileSortSelect}
            classNames={{ label: styles.inputLabel, input: styles.filterInput, dropdown: styles.dropdown, option: styles.option }}
            value={sort?.key ?? null}
            onChange={(key) => { setSort((current) => key ? { key, direction: current?.key === key ? current.direction : "asc" } : null); setPage(1); }}
            data={columns.flatMap((column) => visibility.isVisible(column.key) && column.sortKey && typeof column.label === "string" ? [{ value: column.sortKey, label: column.label }] : [])}
            clearable />
          <ActionIcon type="button" variant="default" className={styles.mobileSortDirection} disabled={!sort}
            aria-label={!sort ? t.sortDirection : sort.direction === "asc" ? t.sortDescending : t.sortAscending}
            title={!sort ? t.sortDirection : sort.direction === "asc" ? t.sortDescending : t.sortAscending}
            onClick={() => { if (sort) changeSort(sort.key); }}>
            {sort?.direction === "desc" ? <IconSortDescending size={17} /> : <IconSortAscending size={17} />}
          </ActionIcon>
        </div>
        <Button type="button" variant="default" className={styles.resetButton} leftSection={<IconRefresh size={16} />} aria-label={t.resetFilters} onClick={resetFilters} disabled={!search && !hasSelectFilters}>{t.reset}</Button>
      </div>
      <ResponsiveDataTable label={t.registered} rows={visible} columns={columns} rowKey={(row) => row.id} sort={sort} onSort={changeSort} message={message}
        visibility={visibility} visibilityLabels={visibilityLabels} visibilityControlPlacement="external"
        serialNumber={serialNumber}
        renderMobileCard={(row, index, isVisible) => {
          const visitorVisible = isVisible("visitor");
          const meta = [
            isVisible(SERIAL_COLUMN_KEY) ? <span key="serial" className={styles.mobileSerial} aria-label={t.serial + " " + (first + index)}>#{first + index}</span> : null,
            isVisible("code") ? value(row.code) : null,
          ].filter((part) => part !== null);
          const hostVisible = isVisible("host");
          const details = [isVisible("type") ? value(row.type) : null, isVisible("validFrom") ? `${t.from}: ${value(visitorPassValidityLabel(row, "validFrom"))}` : null, isVisible("validTo") ? `${t.to}: ${value(visitorPassValidityLabel(row, "validTo"))}` : null].filter((part) => part !== null);
          return <div className={styles.passCard}>
            {(visitorVisible || meta.length > 0 || hostVisible || isVisible("status")) && <div className={styles.cardTop}>
              {(visitorVisible || meta.length > 0 || hostVisible) && <div className={styles.person}>{visitorVisible && avatar(row)}<div className={styles.personDetails}>
                {visitorVisible && <strong title={value(row.visitor)}>{value(row.visitor)}</strong>}
                {meta.length > 0 && <small>{meta.map((part, i) => <span key={i}>{i > 0 && " · "}{part}</span>)}</small>}
                {hostVisible && <small>{t.host}: {host(row)}</small>}
              </div></div>}
              {isVisible("status") && <PassStatus status={value(row.status)} lang={lang} />}
            </div>}
            {(details.length > 0 || isVisible("actions")) && <div className={[styles.cardBottom, !visitorVisible ? styles.noAvatar : ""].join(" ")}>
              {details.length > 0 && <span className={`${styles.mono} ${styles.muted}`}>{details.join(" · ")}</span>}{isVisible("actions") && actions(row)}
            </div>}
          </div>;
        }}
        footer={<span className={styles.resultCount}>{t.showing(first, last, pageData.total)}</span>}
        pagination={{ page: currentPage, pageSize, totalPages, onChange: setPage, label: t.pagination, previousLabel: t.previousPage, nextLabel: t.nextPage, pageLabel: t.pageNumber }} />
    </section></ExportSelectionProvider>

    <VisitorPassQrModal opened={!!qrRow && !reactivating} onClose={() => setQrRow(null)} pass={qrRow}
      onReactivate={reactivateQrPass} reactivating={update.isPending} />
    <ReactivatePassModal opened={reactivating} onClose={() => setReactivating(false)} pass={qrRow}
      onReactivate={submitQrReactivation} loading={update.isPending} />
    <ConfirmDeleteModal opened={!!deleteRow} onClose={closeDelete} onConfirm={() => void confirmDelete()}
      title={t.deleteTitle} subtitle={t.deleteSubtitle} message={t.deleteMessage} warning={t.deleteWarning}
      recordCode={detailText(deleteRow?.code)} recordName={detailText(deleteRow?.visitor)}
      confirmLabel={t.deleteConfirm} cancelLabel={t.cancel} closeLabel={t.closeModal}
      lang={lang === "mm" ? "my" : "en"} loading={remove.isPending} />
  </div>;
}
