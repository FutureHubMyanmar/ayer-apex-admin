"use client";

import { ListDateFields, useListDateRange } from "@/components/crud/list-date-range";
import { ListExportButtons } from "@/components/crud/list-export-buttons";

import { SimpleGrid, ActionIcon, Button, Select, TextInput, UnstyledButton } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconChevronRight, IconHistory, IconQrcode, IconRefresh, IconSearch, IconTruck,
  IconUserPlus, IconUsers,
} from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { api } from "@/lib/client/api";
import { useResourceList, useResourceMutations, type Option, type ResourceRow } from "@/lib/client/use-resource";
import type { DashboardSummary } from "@/lib/dashboard-summary";
import { appDayjs, appISOString } from "@/lib/date-time";
import styles from "./visitor-dashboard.module.css";

const resources = ["visitors", "visitor-approvals", "deliveries", "visitor-passes"] as const;
type Resource = typeof resources[number];
type LogRow = { id: string; kind: "visitor" | "delivery"; name: string; description: string; unit: string; code: string; time: string; date: string; timestamp: number; status: string };

const copy = {
  en: {
    title: "Visitor Operations", description: "Live building presence, gate approvals, active QR passes, and parcel deliveries.",
    synced: "Synced", refresh: "Refresh telemetry", create: "Create Visitor", visitors: "Visitors", approvals: "Approvals",
    deliveries: "Deliveries", passes: "Active Passes", inside: "in", pending: "pending", arrived: "arrived", active: "active",
    all: "All", checkedIn: "Checked In", checkedOut: "Checked Out", search: "Filter by name or unit...", log: "Live Log",
    person: "Person / Courier", destination: "Destination", passTime: "Pass / Time", status: "Status", action: "Action",
    checkout: "Check out", view: "View", more: "Show more", empty: "No matching visitors or deliveries.", loading: "Loading records…",
    activity: "6-Month Activity & Status", activityDescription: "Myanmar time · Record creation volume and current stored statuses",
    analyze: "Analyze", distribution: "Status Distribution", total: "Total", noStatus: "No statuses recorded yet.",
    createDescription: "Register a walk-in visitor or manage QR passes.", name: "Visitor full name", host: "Select host unit...", qr: "QR Passes",
    needsApproval: "Needs Approval", noApprovals: "No requests need approval.", approve: "Approve", decline: "Decline",
    declineConfirm: "Decline this visitor access request?", cancel: "Cancel", confirm: "Decline request",
    quickAccess: "Quick Access", allVisitors: "All Visitors", visitorPasses: "Visitor Passes", deliveryLogs: "Delivery Logs", history: "Visitor History",
    failed: "Some visitor data could not be loaded.", retry: "Try again", saved: "Visitor checked in.", error: "Unable to save", approvalSaved: "Approval updated.",
    nameRequired: "Enter a visitor name and select a host unit.", noUnits: "Host units could not be loaded.", noUnitsFound: "No host units found.",
    chartUnavailable: "Activity data is unavailable.", liveUnavailable: "The live log could not be loaded.",
    statusUnavailable: "Status data is unavailable.", recorded: "Showing recent records", pendingError: "Approval requests could not be loaded.",
    metricLabels: ["Visitors", "Approvals", "Deliveries", "Passes"],
  },
  mm: {
    title: "ဧည့်သည် စီမံခန့်ခွဲမှု", description: "ဧည့်သည်ဝင်ထွက်မှု၊ ဝင်ပေါက်အတည်ပြုချက်၊ QR ဝင်ခွင့်နှင့် ပို့ဆောင်မှုများကို ကြည့်ရှုပါ။",
    synced: "နောက်ဆုံးရယူချိန်", refresh: "ပြန်လည်ရယူရန်", create: "ဧည့်သည်ထည့်ရန်", visitors: "ဧည့်သည်များ", approvals: "အတည်ပြုချက်များ",
    deliveries: "ပို့ဆောင်မှုများ", passes: "အသုံးပြုဆဲကတ်များ", inside: "ဦး ဝင်ရောက်ထား", pending: "ခု စောင့်ဆိုင်း", arrived: "ခု ရောက်ရှိ", active: "ခု အသုံးပြုဆဲ",
    all: "အားလုံး", checkedIn: "ဝင်ရောက်ထား", checkedOut: "ထွက်ခွာပြီး", search: "အမည် သို့မဟုတ် အခန်းဖြင့် ရှာရန်...", log: "လက်ရှိမှတ်တမ်း",
    person: "ဧည့်သည် / ပို့ဆောင်သူ", destination: "သွားမည့်အခန်း", passTime: "ကတ် / အချိန်", status: "အခြေအနေ", action: "လုပ်ဆောင်ချက်",
    checkout: "ထွက်ခွာရန်", view: "ကြည့်ရန်", more: "ပိုမိုကြည့်ရန်", empty: "ကိုက်ညီသော ဧည့်သည် သို့မဟုတ် ပို့ဆောင်မှု မရှိပါ။", loading: "မှတ်တမ်းများ ရယူနေသည်…",
    activity: "၆ လစာ လှုပ်ရှားမှုနှင့် အခြေအနေ", activityDescription: "မြန်မာစံတော်ချိန် · မှတ်တမ်းအသစ်နှင့် သိမ်းထားသောအခြေအနေများ",
    analyze: "ခွဲခြမ်းရန်", distribution: "အခြေအနေအလိုက်", total: "စုစုပေါင်း", noStatus: "အခြေအနေမှတ်တမ်း မရှိသေးပါ။",
    createDescription: "ဧည့်သည်အသစ် မှတ်ပုံတင်ပါ သို့မဟုတ် QR ဝင်ခွင့်များကို စီမံပါ။", name: "ဧည့်သည်အမည်အပြည့်အစုံ", host: "အိမ်ရှင်အခန်း ရွေးပါ...", qr: "QR ဝင်ခွင့်များ",
    needsApproval: "အတည်ပြုရန်လိုအပ်သည်", noApprovals: "အတည်ပြုရန် တောင်းဆိုချက် မရှိပါ။", approve: "အတည်ပြုရန်", decline: "ပယ်ချရန်",
    declineConfirm: "ဤဧည့်သည်ဝင်ခွင့်တောင်းဆိုချက်ကို ပယ်ချပါမည်လား။", cancel: "မလုပ်တော့ပါ", confirm: "ပယ်ချရန်",
    quickAccess: "အမြန်ဝင်ရောက်ရန်", allVisitors: "ဧည့်သည်အားလုံး", visitorPasses: "ဧည့်သည်ဝင်ခွင့်ကတ်များ", deliveryLogs: "ပို့ဆောင်မှုမှတ်တမ်းများ", history: "ဧည့်သည်မှတ်တမ်း",
    failed: "ဧည့်သည်အချက်အလက်အချို့ကို ရယူ၍မရပါ။", retry: "ထပ်မံကြိုးစားရန်", saved: "ဧည့်သည်ဝင်ရောက်မှု မှတ်တမ်းတင်ပြီးပါပြီ။", error: "သိမ်းဆည်း၍မရပါ", approvalSaved: "အတည်ပြုချက် ပြောင်းလဲပြီးပါပြီ။",
    nameRequired: "ဧည့်သည်အမည်နှင့် အိမ်ရှင်အခန်းကို ဖြည့်ပါ။", noUnits: "အခန်းစာရင်း ရယူ၍မရပါ။", noUnitsFound: "အခန်းမတွေ့ပါ။",
    chartUnavailable: "လှုပ်ရှားမှုအချက်အလက် ရယူ၍မရပါ။", liveUnavailable: "လက်ရှိမှတ်တမ်း ရယူ၍မရပါ။",
    statusUnavailable: "အခြေအနေအချက်အလက် ရယူ၍မရပါ။", recorded: "နောက်ဆုံးမှတ်တမ်းများ", pendingError: "အတည်ပြုချက်များ ရယူ၍မရပါ။",
    metricLabels: ["ဧည့်သည်များ", "အတည်ပြုချက်များ", "ပို့ဆောင်မှုများ", "ဝင်ခွင့်များ"],
  },
};

const colors = ["#b0163f", "#0a6b53", "#2a5885", "#9a5b00", "#767777", "#ba1a1a"];
const statusCount = (summary: DashboardSummary | undefined, status: string) => summary?.statuses.find((item) => item.name === status)?.value ?? 0;
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

function logTime(value: unknown) {
  if (!value || !appDayjs(String(value)).isValid()) return "—";
  return `${appDayjs(String(value)).format("HH:mm")} MMT`;
}

function LogAction({ row, checkoutLabel, viewLabel, busy, onCheckout }: {
  row: LogRow; checkoutLabel: string; viewLabel: string; busy: boolean; onCheckout: (row: LogRow) => void;
}) {
  if (row.kind === "visitor" && row.status === "Checked In") {
    return <Button type="button" variant="default" className={styles.outlineButton} disabled={busy}
      aria-label={`${checkoutLabel}: ${row.name}`} onClick={() => onCheckout(row)}>{checkoutLabel}</Button>;
  }
  const href = row.kind === "delivery" ? `/dashboard/visitors/delivery/${row.id}` : `/dashboard/visitors/history/${row.id}`;
  return <Button component={Link} href={href} variant="default" className={styles.outlineButton}
    aria-label={`${viewLabel}: ${row.name}`}>{viewLabel}</Button>;
}

export function VisitorDashboard() {
  const { lang } = useTranslation();
  const t = copy[lang];
  const client = useQueryClient();
  const [metric, setMetric] = useState<Resource>("visitors");
  const [filter, setFilter] = useState<"all" | "checked-in" | "deliveries">("all");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(5);
  const dateRange = useListDateRange(() => setVisibleCount(5));
  const [visitorName, setVisitorName] = useState("");
  const [hostUnit, setHostUnit] = useState("");
  const [formError, setFormError] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);

  const summaries = useQueries({ queries: resources.map((resource) => ({
    queryKey: ["menu-summary", `/api/resources/${resource}/summary`],
    queryFn: () => api<DashboardSummary>(`/api/resources/${resource}/summary`),
    staleTime: 60_000,
  })) });
  const trend = useQuery({
    queryKey: ["menu-summary", `/api/resources/${metric}/summary`, "trend"],
    queryFn: () => api<DashboardSummary>(`/api/resources/${metric}/summary?trend=1`),
    staleTime: 60_000,
  });
  const activePasses = useQuery({ queryKey: ["visitor-dashboard", "active-passes"], queryFn: () => api<{ activePasses: number }>("/api/visitor-dashboard"), staleTime: 60_000 });
  const visitors = useResourceList("visitors");
  const deliveries = useResourceList("deliveries");
  const pendingApprovals = useResourceList("visitor-approvals", { status: "Pending" });
  const units = useQuery({ queryKey: ["units", "options"], queryFn: () => api<Option[]>("/api/resources/units?options=1"), staleTime: 60_000 });
  const visitorMutation = useResourceMutations("visitors");
  const approvalMutation = useResourceMutations("visitor-approvals");
  const [visitorSummary, approvalSummary, deliverySummary] = summaries.map((query) => query.data);
  const pending = statusCount(approvalSummary, "Pending");
  const inside = statusCount(visitorSummary, "Checked In");
  const arrived = statusCount(deliverySummary, "Arrived");
  const busy = summaries.some((query) => query.isFetching) || visitors.isFetching || deliveries.isFetching || pendingApprovals.isFetching || trend.isFetching || activePasses.isFetching;
  const timestamps = [...summaries.map((query) => query.dataUpdatedAt), visitors.dataUpdatedAt, deliveries.dataUpdatedAt, pendingApprovals.dataUpdatedAt, activePasses.dataUpdatedAt];
  const syncedAt = timestamps.every(Boolean) ? Math.min(...timestamps) : 0;
  const hasError = summaries.some((query) => query.isError) || visitors.isError || deliveries.isError || pendingApprovals.isError || activePasses.isError;
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: ["menu-summary"] }), client.invalidateQueries({ queryKey: ["visitor-dashboard"] }),
    client.invalidateQueries({ queryKey: ["visitors"] }), client.invalidateQueries({ queryKey: ["visitor-approvals"] }),
    client.invalidateQueries({ queryKey: ["deliveries"] }), client.invalidateQueries({ queryKey: ["units", "options"] }),
  ]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void client.invalidateQueries({ queryKey: ["menu-summary"] });
      void client.invalidateQueries({ queryKey: ["visitor-dashboard"] });
      void client.invalidateQueries({ queryKey: ["visitors"] });
      void client.invalidateQueries({ queryKey: ["visitor-approvals"] });
      void client.invalidateQueries({ queryKey: ["deliveries"] });
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [client]);

  const rows = useMemo<LogRow[]>(() => {
    const visitorRows = visitors.rows.map((row: ResourceRow): LogRow => ({
      id: row.id, kind: "visitor", name: row.name || "—", description: [row.type, row.purpose !== "-" ? row.purpose : null].filter(Boolean).join(" · "),
      unit: row.unit || "—", code: row.code || "—", date: row.date, time: logTime(row._raw.checkIn), timestamp: new Date(row._raw.checkIn).getTime() || 0, status: row.status || "—",
    }));
    const deliveryRows = deliveries.rows.map((row: ResourceRow): LogRow => ({
      id: row.id, kind: "delivery", name: row.company || "—", description: [row.item, row.gate].filter(Boolean).join(" · "),
      unit: row.unit || "—", code: row.code || "—", date: row.arrival, time: logTime(row._raw.arrival), timestamp: new Date(row._raw.arrival).getTime() || 0, status: row.status || "—",
    }));
    return [...visitorRows, ...deliveryRows].sort((a, b) => b.timestamp - a.timestamp);
  }, [visitors.rows, deliveries.rows]);
  const filteredRows = rows.filter((row) => {
    const matchesFilter = filter === "all" || (filter === "checked-in" && row.kind === "visitor" && row.status === "Checked In") || (filter === "deliveries" && row.kind === "delivery");
    return dateRange.matches(row.date) && matchesFilter && `${row.name} ${row.unit} ${row.code}`.toLowerCase().includes(search.trim().toLowerCase());
  });
  const focusSummary = trend.data ?? summaries[resources.indexOf(metric)]?.data;
  const statusTotal = focusSummary?.statuses.reduce((sum, item) => sum + item.value, 0) ?? 0;
  const maxTrend = Math.max(1, ...(trend.data?.trend.map((item) => item.value) ?? []));
  const spotlight = pendingApprovals.rows[0];

  const createVisitor = async (event: FormEvent) => {
    event.preventDefault();
    if (!visitorName.trim() || !hostUnit) { setFormError(t.nameRequired); return; }
    setFormError("");
    try {
      await visitorMutation.create.mutateAsync({ name: visitorName.trim(), unitId: hostUnit, type: "Guest", status: "Checked In", checkIn: appISOString(new Date()) });
      setVisitorName(""); setHostUnit("");
      notifications.show({ color: "green", message: t.saved });
    } catch (error) { setFormError((error as Error).message || t.error); }
  };
  const checkout = async (row: LogRow) => {
    try {
      await visitorMutation.update.mutateAsync({ id: row.id, values: { status: "Checked Out", checkOut: appISOString(new Date()) } });
      notifications.show({ color: "green", message: `${row.name}: ${t.checkedOut}` });
    } catch (error) { notifications.show({ color: "red", title: t.error, message: (error as Error).message }); }
  };
  const changeApproval = async (status: "Approved" | "Rejected") => {
    if (!spotlight) return;
    try {
      await approvalMutation.update.mutateAsync({ id: spotlight.id, values: { status } });
      notifications.show({ color: "green", message: t.approvalSaved });
    } catch (error) { notifications.show({ color: "red", title: t.error, message: (error as Error).message }); }
  };
  const decline = () => modals.openConfirmModal({ title: t.decline, centered: true, children: <p>{t.declineConfirm}</p>, labels: { confirm: t.confirm, cancel: t.cancel }, confirmProps: { color: "red" }, onConfirm: () => void changeApproval("Rejected") });

  const summaryCards = [
    { label: t.visitors, value: visitorSummary?.total, badge: visitorSummary ? `${inside} ${t.inside}` : "—", tone: "success" },
    { label: t.approvals, value: approvalSummary?.total, badge: approvalSummary ? `${pending} ${t.pending}` : "—", tone: "warning" },
    { label: t.deliveries, value: deliverySummary?.total, badge: deliverySummary ? `${arrived} ${t.arrived}` : "—", tone: "info" },
    { label: t.passes, value: activePasses.data?.activePasses, badge: activePasses.data ? `${activePasses.data.activePasses} ${t.active}` : "—", tone: "rose" },
  ];

  return (
    <div className={styles.content}>
      {hasError && <div className={styles.errorBanner} role="alert">{t.failed} <UnstyledButton type="button" onClick={() => void refresh()}>{t.retry}</UnstyledButton></div>}
      <div className={styles.primary}>
        <section className={styles.hero} aria-labelledby="visitor-dashboard-title">
          <VisitorBreadcrumb items={[{ label: lang === "mm" ? "ဧည့်သည်" : "Visitor" }, { label: lang === "mm" ? "အကျဉ်းချုပ်" : "Overview" }]} />
          <div className={styles.headingRow}>
            <div><h1 id="visitor-dashboard-title">{t.title}</h1><p className={styles.description}>{t.description}</p><p className={styles.mobileSync}>{syncedAt ? `${t.synced} ${appDayjs(syncedAt).format("HH:mm")} MMT` : " "}</p></div>
            <div className={styles.headingActions}>
              <span className={styles.sync}>{syncedAt ? `${t.synced} ${appDayjs(syncedAt).format("HH:mm")} MMT` : " "}</span>
              <ActionIcon type="button" variant="default" className={styles.refresh} aria-label={t.refresh} onClick={() => void refresh()} disabled={busy}><IconRefresh size={18} /></ActionIcon>
              <Button type="button" className={styles.headingCreate} leftSection={<IconUserPlus size={18} />} onClick={() => nameInput.current?.focus()}>{t.create}</Button>
            </div>
          </div>
          <StatisticCards cards={summaryCards.map(card => ({ label: card.label, value: card.value?.toLocaleString() ?? "—", note: card.badge, tone: card.tone }))} />
        </section>

        <section className={`${styles.card} ${styles.live}`} aria-label={t.log}>
          <div className={styles.mobileLogHeading}><h2>{t.log}</h2><span>{visitorSummary ? `${inside} ${t.active}` : "—"}</span></div>
          <div className={styles.toolbar}>
            <div className={styles.filters} role="group" aria-label={t.log}>
              {([['all', `${t.all} (${visitorSummary && deliverySummary ? visitorSummary.total + deliverySummary.total : '—'})`], ['checked-in', `${t.checkedIn} (${visitorSummary ? inside : '—'})`], ['deliveries', `${t.deliveries} (${deliverySummary?.total ?? '—'})`]] as const).map(([value, label]) => <Button key={value} type="button" variant="default" aria-pressed={filter === value} className={`${styles.filterButton} ${filter === value ? styles.filterActive : ""}`} onClick={() => { setFilter(value); setVisibleCount(5); }}>{label}</Button>)}
            </div>
            <TextInput className={styles.search} classNames={{ input: styles.searchInput, section: styles.searchSection }}
              type="search" aria-label={t.search} placeholder={t.search} leftSection={<IconSearch size={18} />} leftSectionWidth={36}
              value={search} onChange={(event) => { setSearch(event.currentTarget.value); setVisibleCount(5); }} />
          </div>
          <SimpleGrid cols={{ base: 1, sm: 2 }} p="md"><ListDateFields range={dateRange} /></SimpleGrid>
          <ListExportButtons title={t.log} source={{ rows: filteredRows, columns: ["name", "description", "unit", "code", "time", "status"] }} />
        <div className={styles.tableScroll}><table className={styles.table}><thead><tr><th>{t.person}</th><th>{t.destination}</th><th>{t.passTime}</th><th>{t.status}</th><th>{t.action}</th></tr></thead><tbody>
            {filteredRows.slice(0, visibleCount).map((row) => <tr key={`${row.kind}-${row.id}`}><td><div className={styles.person}><span className={`${styles.personAvatar} ${row.kind === "delivery" ? styles.deliveryAvatar : ""}`}>{row.kind === "delivery" ? <IconTruck size={16} /> : initials(row.name)}</span><div><strong>{row.name}</strong><small>{row.description}</small></div></div></td><td>{row.unit}</td><td><span className={styles.mono}>{row.code}</span><small className={styles.mono}>{row.time}</small></td><td><span className={`${styles.badge} ${row.status === "Checked In" ? styles.success : row.status === "Arrived" ? styles.info : styles.neutral}`}>{row.status}</span></td><td><div className={styles.rowActions}><LogAction row={row} checkoutLabel={t.checkout} viewLabel={t.view} busy={visitorMutation.update.isPending} onCheckout={(item) => void checkout(item)} /></div></td></tr>)}
          </tbody></table></div>
          <div className={styles.mobileRows}>{filteredRows.slice(0, visibleCount).map((row) => <div className={styles.mobileRow} key={`${row.kind}-${row.id}`}><div className={styles.person}><span className={`${styles.personAvatar} ${row.kind === "delivery" ? styles.deliveryAvatar : ""}`}>{row.kind === "delivery" ? <IconTruck size={16} /> : initials(row.name)}</span><div><strong>{row.name}</strong><small>{row.unit} · {row.time}</small></div></div><LogAction row={row} checkoutLabel={t.checkout} viewLabel={t.view} busy={visitorMutation.update.isPending} onCheckout={(item) => void checkout(item)} /></div>)}</div>
          {(visitors.isLoading || deliveries.isLoading) ? <p className={styles.logMessage}>{t.loading}</p> : (visitors.isError || deliveries.isError) && !rows.length ? <p className={styles.logMessage}>{t.liveUnavailable}</p> : !filteredRows.length ? <p className={styles.logMessage}>{t.empty}</p> : null}
          {filteredRows.length > visibleCount && <div className={styles.logFooter}><span>{t.recorded}</span><UnstyledButton type="button" onClick={() => setVisibleCount((value) => value + 10)}>{t.more}</UnstyledButton></div>}
        </section>

        <section className={`${styles.card} ${styles.analytics}`} aria-label={t.activity}>
          <div className={styles.analyticsHeader}>
            <div><h2>{t.activity}</h2><p>{t.activityDescription}</p></div>
            <Select aria-label={t.analyze} className={styles.metricSelect} classNames={{ input: styles.metricInput, dropdown: styles.selectDropdown, option: styles.selectOption }}
              value={metric} onChange={(value) => { if (value) setMetric(value as Resource); }} allowDeselect={false}
              data={resources.map((resource, index) => ({ value: resource, label: `${t.analyze}: ${t.metricLabels[index]}` }))} />
          </div>
          <div className={styles.analyticsBody}>
            <div className={styles.chart} role="img" aria-label={trend.data?.trend.map((item) => `${item.month}: ${item.value}`).join(", ") || t.chartUnavailable}>
              {trend.data ? <><div className={styles.chartAxis}><span>{maxTrend}</span><span>{Math.ceil(maxTrend / 2)}</span><span>0</span></div><div className={styles.bars}>{trend.data.trend.map((item) => <div className={styles.barColumn} key={item.month}><div className={styles.bar} style={{ height: `${Math.max(item.value ? 4 : 1, item.value / maxTrend * 100)}%`, background: item.value ? "#b0163f" : "#f1f1f1" }} title={`${item.month}: ${item.value}`} /><span>{appDayjs(`${item.month}-01`).format("MMM")}</span></div>)}</div></> : <p>{trend.isLoading ? t.loading : t.chartUnavailable}</p>}
            </div>
            <div className={styles.statusBox}><div className={styles.statusHeading}><span className={styles.desktopStatusTitle}>{t.distribution}</span><h2 className={styles.mobileStatusTitle}>{lang === "mm" ? "အခြေအနေအလိုက်" : "Status Breakdown"}</h2><span className={styles.mono}>{focusSummary ? `${statusTotal} ${t.total}` : "—"}</span></div><div className={styles.statusBar}>{focusSummary?.statuses.map((item, index) => <span key={item.name} style={{ width: `${statusTotal ? item.value / statusTotal * 100 : 0}%`, background: colors[index % colors.length] }} title={`${item.name}: ${item.value}`} />)}</div><div className={styles.legend}>{focusSummary?.statuses.length ? focusSummary.statuses.map((item, index) => <span key={item.name}><i style={{ background: colors[index % colors.length] }} />{lang === "mm" && item.name === "Checked In" ? t.checkedIn : lang === "mm" && item.name === "Checked Out" ? t.checkedOut : item.name} ({item.value})</span>) : <span>{focusSummary ? t.noStatus : t.statusUnavailable}</span>}</div></div>
          </div>
        </section>
      </div>

      <aside className={styles.side} aria-label={t.quickAccess}>
        <section className={styles.createCard} aria-labelledby="create-visitor-title">
          <div className={styles.createHeading}><div><h2 id="create-visitor-title">{t.create}</h2><p>{t.createDescription}</p></div><span><IconQrcode size={20} /></span></div>
          <form onSubmit={(event) => void createVisitor(event)}>
            <TextInput ref={nameInput} classNames={{ input: styles.createInput }} aria-label={t.name} placeholder={t.name}
              value={visitorName} onChange={(event) => setVisitorName(event.currentTarget.value)} />
            <Select aria-label={t.host} placeholder={units.isError ? t.noUnits : t.host}
              classNames={{ input: styles.createInput, dropdown: styles.selectDropdown, option: styles.selectOption }}
              value={hostUnit || null} onChange={(value) => setHostUnit(value ?? "")} data={units.data ?? []}
              searchable allowDeselect={false} nothingFoundMessage={t.noUnitsFound} disabled={units.isLoading || units.isError} />
            <div className={styles.createActions}>
              <Button type="submit" className={styles.createSubmit} leftSection={<IconUserPlus size={18} />} disabled={visitorMutation.create.isPending}>{t.create}</Button>
              <Button component={Link} href="/dashboard/visitors/registration" className={styles.createSecondary}>{t.qr}</Button>
            </div>
            {formError && <p className={styles.formError} role="alert">{formError}</p>}
          </form>
        </section>
        <section className={`${styles.card} ${styles.approval}`} aria-labelledby="needs-approval-title">
          <div className={styles.sectionHeading}><h2 id="needs-approval-title">{t.needsApproval}</h2><span className={`${styles.badge} ${styles.warning}`}>{approvalSummary ? `${pending} ${t.pending}` : "—"}</span></div>
          {pendingApprovals.isLoading ? <p className={styles.muted}>{t.loading}</p> : pendingApprovals.isError ? <p className={styles.muted}>{t.pendingError}</p> : spotlight ? <div className={styles.approvalItem}>
            <div className={styles.approvalDetails}><div><Link href={`/dashboard/visitors/approval/${spotlight.id}`} className={styles.approvalName}>{spotlight.visitor}</Link><p>{[spotlight.purpose !== "-" ? spotlight.purpose : null, spotlight.hostUnit].filter(Boolean).join(" · ")}</p></div><span className={styles.mono}>{logTime(spotlight._raw.requestedAt)}</span></div>
            <div className={styles.approvalActions}>
              <Button type="button" className={styles.approveButton} onClick={() => void changeApproval("Approved")} disabled={approvalMutation.update.isPending}>{t.approve}</Button>
              <Button type="button" variant="default" className={styles.declineButton} onClick={decline} disabled={approvalMutation.update.isPending}>{t.decline}</Button>
            </div>
          </div> : <p className={styles.muted}>{t.noApprovals}</p>}
        </section>
        <section className={`${styles.card} ${styles.quickAccess}`} aria-labelledby="quick-access-title"><h2 id="quick-access-title">{t.quickAccess}</h2>{[{ label: t.allVisitors, href: "/dashboard/visitors", Icon: IconUsers }, { label: t.visitorPasses, href: "/dashboard/visitors/registration", Icon: IconQrcode }, { label: t.deliveryLogs, href: "/dashboard/visitors/delivery", Icon: IconTruck }, { label: t.history, href: "/dashboard/visitors/history", Icon: IconHistory }].map(({ label, href, Icon }) => <Link key={href} href={href}><span><Icon size={18} />{label}</span><IconChevronRight size={18} /></Link>)}</section>
      </aside>
    </div>
  );
}
