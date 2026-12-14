"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Badge, Button, Tabs } from "@mantine/core";
import { IconBed, IconBolt, IconChevronRight, IconDroplet, IconEdit, IconFileDescription, IconHome, IconRulerMeasure, IconTools, IconUsers } from "@tabler/icons-react";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { DetailLoader } from "@/components/crud/detail-loader";
import { EditRecordButton } from "@/components/crud/edit-record-button";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { api } from "@/lib/client/api";
import { useResourceItem, useResourceList, type ResourceRow } from "@/lib/client/use-resource";
import { appDayjs } from "@/lib/date-time";
import styles from "./floor-detail.module.css";

type Tab = "rooms" | "requests" | "visitors" | "electricity" | "water" | "documents";
type Currency = { currencySymbol?: string; symbolPosition?: string };
const text = (v: unknown) => v == null || v === "" || v === "-" ? "—" : String(v);
const statusColor = (v: unknown) => /occupied|active|complete|paid/i.test(String(v)) && !/unpaid|inactive/i.test(String(v)) ? "green" : /available|vacant/i.test(String(v)) ? "red" : /maintenance|pending|progress/i.test(String(v)) ? "orange" : "gray";
const isUtility = (row: ResourceRow, type: "electricity" | "water") => type === "electricity" ? /electric/i.test(String(row.type)) : /water/i.test(String(row.type));
const tabs: { id: Tab; label: string }[] = [
  { id: "rooms", label: "Rooms" }, { id: "requests", label: "Service Requests History" },
  { id: "visitors", label: "Floor Visitor History" }, { id: "electricity", label: "Electricity Bills" },
  { id: "water", label: "Water Bills" }, { id: "documents", label: "Documents" },
];

export default function FloorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>("rooms");
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const floor = useResourceItem("floors", id);
  const item = floor.data;
  const units = useResourceList("units", { floorId: id }, !!id);
  const currency = useQuery({ queryKey: ["settings", "currency-tax"], queryFn: () => api<Currency>("/api/settings/currency-tax"), enabled: !!item });
  // Query each unit by its ID so the API enforces its existing permissions and unit filter.
  const histories = useQueries({ queries: units.rows.flatMap(unit => [
    { queryKey: ["floor-history", "utility-bills", unit.id], queryFn: () => api<ResourceRow[]>(`/api/resources/utility-bills?unitId=${encodeURIComponent(unit.id)}`), enabled: tab === "rooms" || tab === "electricity" || tab === "water" },
    { queryKey: ["floor-history", "visitors", unit.id], queryFn: () => api<ResourceRow[]>(`/api/resources/visitors?unitId=${encodeURIComponent(unit.id)}`), enabled: tab === "rooms" || tab === "visitors" },
    { queryKey: ["floor-history", "maintenance-requests", unit.id], queryFn: () => api<ResourceRow[]>(`/api/resources/maintenance-requests?unitId=${encodeURIComponent(unit.id)}`), enabled: tab === "requests" },
  ]) });

  if (floor.isLoading) return <DetailLoader />;
  if (!item) return <div role="alert">Floor could not be loaded. <Button variant="subtle" onClick={() => void floor.refetch()}>Try again</Button> <Button component={Link} href="/dashboard/floors" variant="subtle">Back to floors</Button></div>;

  const group = (offset: number) => histories.filter((_, index) => index % 3 === offset);
  const history = (offset: number) => group(offset).flatMap(query => query.data ?? []);
  const state = (offset: number) => units.isLoading || group(offset).some(query => query.isLoading) ? "loading" : units.isError || group(offset).some(query => query.isError) ? "error" : group(offset).some(query => (query.data?.length ?? 0) >= 5000) ? "limit" : "ready";
  const billState = state(0);
  const visitorState = state(1);
  const requestState = state(2);
  const bills = history(0);
  const visitors = history(1);
  const requests = history(2);
  const currentMonth = appDayjs().format("YYYY-MM");
  const today = appDayjs().format("YYYY-MM-DD");
  const unitCounts = (pattern: RegExp) => units.rows.filter(row => pattern.test(String(row.status))).length;
  const count = (pattern: RegExp) => units.isLoading ? "…" : units.isError ? "—" : String(unitCounts(pattern));
  const billTotal = (type: "electricity" | "water") => {
    if (billState === "loading" || currency.isLoading) return "…";
    if (billState !== "ready" || currency.isError) return "Unavailable";
    const amounts = bills.filter(row => row.month === currentMonth && isUtility(row, type)).map(row => row._raw.amount == null ? NaN : Number(row._raw.amount));
    if (amounts.some(amount => !Number.isFinite(amount))) return "Unavailable";
    const cents = amounts.reduce((sum, value) => sum + Math.round(value * 100), 0);
    if (!Number.isSafeInteger(cents)) return "Unavailable";
    const amount = (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const symbol = currency.data?.currencySymbol || "$";
    return currency.data?.symbolPosition === "after" ? `${amount} ${symbol}` : `${symbol}${amount}`;
  };
  const buildingId = item._raw.buildingId as string | undefined;
  const buildingHref = buildingId ? `/dashboard/buildings/${encodeURIComponent(buildingId)}` : undefined;
  const unitTotal = units.rows.length;
  const unitNote = (pattern: RegExp) => units.isLoading || units.isError ? undefined : `${unitTotal ? Math.round(unitCounts(pattern) / unitTotal * 100) : 0}%`;
  const summaryCards = [
    { label: "Total Units", value: units.isLoading ? "…" : units.isError ? "—" : unitTotal, note: units.isLoading || units.isError ? undefined : `${unitTotal} units`, tone: "neutral" },
    { label: "Occupied", value: count(/^occupied$/i), note: unitNote(/^occupied$/i), tone: "success" },
    { label: "Vacant", value: count(/^(available|vacant)$/i), note: unitNote(/^(available|vacant)$/i), tone: "info" },
    { label: "Maintenance", value: count(/maintenance/i), note: unitNote(/maintenance/i), tone: "warning" },
  ];
  const unitTitle = units.isLoading ? "Rooms" : `Rooms (${units.isError ? "—" : units.rows.length})`;
  const changeTab = (value: string | null) => { if (value) setTab(value as Tab); setSort(null); };
  const changeSort = (key: string) => setSort(current => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" }));
  const historyRows = tab === "requests" ? requests : tab === "visitors" ? visitors : bills.filter(row => isUtility(row, tab === "water" ? "water" : "electricity"));
  const currentState = tab === "requests" ? requestState : tab === "visitors" ? visitorState : billState;
  const sorted = !sort ? historyRows : [...historyRows].sort((a, b) => {
    const left = sort.key === "amount" ? a._raw.amount : a[sort.key];
    const right = sort.key === "amount" ? b._raw.amount : b[sort.key];
    if (sort.key === "amount" && left != null && right != null && Number.isFinite(Number(left)) && Number.isFinite(Number(right))) {
      return (Number(left) - Number(right)) * (sort.direction === "asc" ? 1 : -1);
    }
    return String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true, sensitivity: "base" }) * (sort.direction === "asc" ? 1 : -1);
  });
  const columns: DataTableColumn<ResourceRow>[] = tab === "requests" ? [
    { key: "date", label: "Date", sortKey: "date", render: row => text(row.date) }, { key: "code", label: "Request", sortKey: "code", render: row => <Link href={`/dashboard/maintenance/${encodeURIComponent(row.id)}`}>{text(row.code)}</Link> },
    { key: "unit", label: "Unit", sortKey: "unit", render: row => text(row.unit) }, { key: "category", label: "Category", sortKey: "category", render: row => text(row.category) },
    { key: "status", label: "Status", sortKey: "status", render: row => <Badge variant="light" color={statusColor(row.status)}>{text(row.status)}</Badge> },
  ] : tab === "visitors" ? [
    { key: "date", label: "Date", sortKey: "date", render: row => text(row.date) }, { key: "name", label: "Visitor", sortKey: "name", render: row => text(row.name) },
    { key: "unit", label: "Unit", sortKey: "unit", render: row => text(row.unit) }, { key: "purpose", label: "Purpose", sortKey: "purpose", render: row => text(row.purpose) },
    { key: "status", label: "Status", sortKey: "status", render: row => <Badge variant="light" color={statusColor(row.status)}>{text(row.status)}</Badge> },
  ] : [
    { key: "month", label: "Month", sortKey: "month", render: row => text(row.month) }, { key: "code", label: "Bill", sortKey: "code", render: row => text(row.code) },
    { key: "unit", label: "Unit", sortKey: "unit", render: row => text(row.unit) }, { key: "amount", label: "Amount", sortKey: "amount", render: row => text(row.amount) },
    { key: "status", label: "Status", sortKey: "status", render: row => <Badge variant="light" color={statusColor(row.status)}>{text(row.status)}</Badge> },
  ];
  const message = currentState === "loading" ? "Loading records…" : currentState === "error" ? "Some records could not be loaded. Check your access and try again." : currentState === "limit" ? "Some results may be incomplete because a unit reached the record limit." : sorted.length === 0 ? "No records found for this floor." : undefined;

  return <div className={styles.page}>
    <PageHeading
      breadcrumb={<VisitorBreadcrumb items={[{ label: "Property", href: "/dashboard/overview/property" }, { label: "Floor List", href: "/dashboard/floors" }, { label: text(item.floor) }]} />}
      title="Floor Details"
      subtitle={<>{text(item.floor)} · {text(item.type)} floor · {buildingHref ? <Link className={styles.building} href={buildingHref}>{text(item.building)}</Link> : text(item.building)}</>}
      action={<div className={styles.headerActions}>{buildingHref && <Button component={Link} href={buildingHref} variant="outline" color="#b0163f">View Building</Button>}<EditRecordButton resource="floors" row={item} variant="light" color="#b0163f" leftSection={<IconEdit size={16} />}>Edit Floor</EditRecordButton></div>}
    />
    <StatisticCards cards={summaryCards} />
    <Tabs value={tab} onChange={changeTab} color="#b0163f" classNames={{ list: styles.tabList, tab: styles.tab }}><Tabs.List>{tabs.map(entry => <Tabs.Tab key={entry.id} value={entry.id}>{entry.id === "rooms" ? unitTitle : entry.label}</Tabs.Tab>)}</Tabs.List></Tabs>
    {tab === "rooms" ? <>
      <StatisticCards cards={[
        { label: `Electricity · ${appDayjs().format("MMM YYYY")}`, value: billTotal("electricity"), description: "Unit bills for this month" },
        { label: `Water · ${appDayjs().format("MMM YYYY")}`, value: billTotal("water"), description: "Unit bills for this month" },
        { label: "Floor visitors today", value: visitorState === "loading" ? "…" : visitorState !== "ready" ? "Unavailable" : visitors.filter(row => row.date === today).length, description: "Check-ins · Myanmar time" },
      ]} />
      <SectionCard title="Apartments on this floor" variant="detail" icon={<IconHome size={18} />} iconTone="pink" actions={<span>{units.isLoading ? "…" : units.isError ? "Unavailable" : `${units.rows.length} units`}</span>}>
        {units.isLoading ? <p>Loading units…</p> : units.isError ? <p role="alert">Units could not be loaded. <Button variant="subtle" onClick={() => void units.refetch()}>Try again</Button></p> : units.rows.length === 0 ? <p>No units are assigned to this floor.</p> : <div className={styles.rooms}>{units.rows.map(unit => <Link key={unit.id} href={`/dashboard/units/${encodeURIComponent(unit.id)}`} className={styles.room}>
          <div className={styles.roomTitle}><IconHome size={20} /><strong>{text(unit.unitNumber)}</strong><IconChevronRight size={16} /></div>
          {unit.resident && unit.resident !== "-" && <span className={styles.resident}>{unit.resident}</span>}
          <span><IconBed size={17} />{unit.bedrooms == null ? "—" : `${unit.bedrooms} ${Number(unit.bedrooms) === 1 ? "bedroom" : "bedrooms"}`}</span>
          <span><IconRulerMeasure size={17} />{text(unit.area)}</span>
          <Badge color={statusColor(unit.status)} variant="light">{text(unit.status)}</Badge>
        </Link>)}</div>}
        <p className={styles.note}>Select a unit to view its details. Unit bills exclude common-area meters.</p>
      </SectionCard>
    </> : tab === "documents" ? <SectionCard title="Documents" variant="detail" icon={<IconFileDescription size={18} />} iconTone="pink"><p>Floor-specific documents are not available yet.</p><Button component={Link} href="/dashboard/documents" variant="subtle" color="#b0163f">View documents</Button></SectionCard> :
      <SectionCard title={tabs.find(entry => entry.id === tab)?.label} variant="detail" icon={tab === "requests" ? <IconTools size={18} /> : tab === "visitors" ? <IconUsers size={18} /> : tab === "water" ? <IconDroplet size={18} /> : <IconBolt size={18} />} iconTone="pink" bodyClassName={styles.tableBody}>
        <ResponsiveDataTable label={tabs.find(entry => entry.id === tab)?.label ?? "Floor history"} rows={sorted} columns={columns} rowKey={row => row.id} serialNumber={{ label: "No." }} sort={sort} onSort={changeSort} message={message} />
        <p className={`${styles.note} ${styles.tableNote}`}>Records belong to units currently assigned to this floor. Up to 5,000 records per unit are available.</p>
      </SectionCard>}
  </div>;
}
