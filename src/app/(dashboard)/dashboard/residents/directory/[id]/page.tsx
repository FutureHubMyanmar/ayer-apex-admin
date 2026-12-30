"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { useState } from "react";
import { ResidentQr } from "@/components/crud/resident-qr";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Badge, Button, Menu } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { IconCheck, IconChevronDown } from "@tabler/icons-react";
import { IconBolt, IconBuilding, IconCalendar, IconCash, IconDeviceTv, IconEdit, IconHome, IconPhone, IconTools, IconTrash, IconUsers, IconWifi } from "@tabler/icons-react";
import { ConfirmDeleteModal } from "@/components/admin-ui/confirm-delete-modal";
import { StatisticCards } from "@/components/admin-ui/statistic-cards";
import { ResponsiveDataTable, type DataTableColumn, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { DetailLoader } from "@/components/crud/detail-loader";
import { EditRecordButton } from "@/components/crud/edit-record-button";
import { masterValueEntries } from "@/lib/master-field-context";
import { Fields } from "@/components/property/property-detail";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useResourceItem, useResourceList, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import { appDayjs } from "@/lib/date-time";
import styles from "./resident-detail.module.css";

type Activity = { id: string; date: string; sort: string; activity: string; reference: string; status: string };
const value = (v: unknown) => v == null || v === "" || v === "-" ? "—" : String(v);
const date = (v: unknown) => typeof v === "string" && v !== "-" && appDayjs(v).isValid() ? appDayjs(v).format("DD MMM YYYY") : "—";
const openBill = (row: ResourceRow) => ["Unpaid", "Overdue"].includes(row.status);
const typeOfBill = (row: ResourceRow) => /internet/i.test(String(row.type)) ? "internet" : /entertainment/i.test(String(row.type)) ? "entertainment" : "utility";
const badgeColor = (status: string) => /paid|complete|active|checked in/i.test(status) && !/unpaid|inactive/i.test(status) ? "green" : /overdue|unpaid|cancel|reject/i.test(status) ? "red" : "yellow";
const activityColumns: DataTableColumn<Activity>[] = [
  { key: "date", label: "Date", sortKey: "sort", render: row => row.date },
  { key: "activity", label: "Activity", sortKey: "activity", render: row => row.activity },
  { key: "reference", label: "Reference", sortKey: "reference", render: row => row.reference },
  { key: "status", label: "Status", sortKey: "status", render: row => <Badge color={badgeColor(row.status)} variant="light">{row.status}</Badge> },
];

function ResidentNavigation({ tabs, active, onSelect }: {
  tabs: { id: string; label: string }[];
  active: string | null;
  onSelect: (id: string) => void;
}) {
  const { ref, width } = useElementSize();
  // Reserve space for More and keep Household in the menu at every width.
  const count = 1 + [280, 440, 640, 840, 960].filter(min => width >= min).length;
  const overflow = tabs.slice(count);
  return (
    <nav ref={ref} className={styles.tabList} aria-label="Resident details">
      {tabs.slice(0, count).map(({ id, label }) => (
        <button key={id} type="button" className={styles.tab} aria-pressed={active === id} onClick={() => onSelect(id)}>
          {label}
        </button>
      ))}
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <button type="button" className={styles.tab} data-active={overflow.some(t => t.id === active)}>
            More <IconChevronDown size={15} aria-hidden />
          </button>
        </Menu.Target>
        <Menu.Dropdown>
          {overflow.map(({ id, label }) => (
            <Menu.Item key={id} onClick={() => onSelect(id)} aria-current={active === id}
              rightSection={active === id ? <IconCheck size={16} /> : null}>
              {label}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    </nav>
  );
}

export default function ResidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [tab, setTab] = useState<string | null>("overview");
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const [deleting, setDeleting] = useState(false);
  const resident = useResourceItem("residents", id);
  const item = resident.data;
  const unitId = item?._raw.unitId as string | undefined | null;
  const family = useResourceList("family-members", { residentId: id }, !!item);
  const bills = useResourceList("utility-bills", { unitId: unitId ?? undefined }, !!unitId);
  const requests = useResourceList("maintenance-requests", { unitId: unitId ?? undefined }, !!unitId);
  const visitors = useResourceList("visitors", { unitId: unitId ?? undefined }, !!unitId);
  const { remove } = useResourceMutations("residents");
  if (resident.isLoading) return <DetailLoader />;
  if (!item) return <RecordLoadPanel label="Resident" list="/dashboard/residents/directory" error={resident.error} retry={() => void resident.refetch()} />;

  const unitHref = unitId ? `/dashboard/units/${encodeURIComponent(unitId)}` : undefined;
  const today = appDayjs().format("YYYY-MM-DD");
  const todayVisitors = visitors.rows.filter(row => row.date === today);
  const openRequests = requests.rows.filter(row => ["Pending", "In Progress"].includes(row.status));
  const pendingBills = bills.rows.filter(openBill);
  const activities: Activity[] = [
    ...bills.rows.map(row => ({ id: `bill-${row.id}`, sort: String(row._raw.createdAt ?? ""), date: date(row._raw.createdAt), activity: `${value(row.type)} bill`, reference: `${value(row.code)} · ${value(row.amount)}`, status: value(row.status) })),
    ...requests.rows.map(row => ({ id: `request-${row.id}`, sort: String(row._raw.date ?? ""), date: date(row._raw.date), activity: value(row.category), reference: value(row.code), status: value(row.status) })),
    ...visitors.rows.map(row => ({ id: `visitor-${row.id}`, sort: String(row._raw.checkIn ?? ""), date: date(row._raw.checkIn), activity: `Visitor: ${value(row.name)}`, reference: value(row.code), status: value(row.status) })),
  ].sort((a, b) => b.sort.localeCompare(a.sort));
  const allLoading = !!unitId && (bills.isLoading || requests.isLoading || visitors.isLoading);
  const anyError = bills.isError || requests.isError || visitors.isError;
  const sourceMessage = !unitId ? "No unit is assigned to this resident." : allLoading ? "Loading activity…" : anyError ? "Some activity could not be loaded; check your access and try again." : activities.length === 0 ? "No activity found for this unit." : undefined;
  const history = (kind: string) => activities.filter(row => kind === "visitors" ? row.id.startsWith("visitor-") : kind === "requests" ? row.id.startsWith("request-") : bills.rows.some(bill => row.id === `bill-${bill.id}` && typeOfBill(bill) === kind));
  const tabs = [{ id: "overview", label: "Overview" }, { id: "utility", label: "Utility Bills History" }, { id: "internet", label: "Internet Bills History" }, { id: "entertainment", label: "Entertainment Bills History" }, { id: "requests", label: "Service Requests History" }, { id: "visitors", label: "Visitor History" }, { id: "household", label: "Household" }];
  const historyIcons: Record<string, React.ReactNode> = { utility: <IconBolt size={18} />, internet: <IconWifi size={18} />, entertainment: <IconDeviceTv size={18} />, requests: <IconTools size={18} />, visitors: <IconUsers size={18} /> };
  const summaryValue = (loading: boolean, error: boolean, count: number) => !unitId ? "—" : loading ? "…" : error ? "Unavailable" : String(count);
  const changeSort = (key: string) => setSort(current => ({ key, direction: current?.key === key && current.direction === "asc" ? "desc" : "asc" }));
  const sortRows = <T extends object>(rows: T[]) => !sort ? rows : [...rows].sort((a, b) => {
    const left = String((a as Record<string, unknown>)[sort.key] ?? "");
    const right = String((b as Record<string, unknown>)[sort.key] ?? "");
    return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" }) * (sort.direction === "asc" ? 1 : -1);
  });
  const changeTab = (next: string | null) => { setTab(next); setSort(null); };

  return <div className={styles.page}>
    <VisitorBreadcrumb items={[{ label: "Resident", href: "/dashboard/overview/residents" }, { label: "Resident List", href: "/dashboard/residents/directory" }, { label: value(item.code) }]} />
    <h1 className={styles.pageTitle}>Resident Detail</h1>
    <header className={styles.profile}>
      <div className={styles.profileTop}>
        <div className={styles.identity}><span className={styles.avatar}>{String(item.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((part: string) => part[0]).join("").toUpperCase()}</span>
          <div><div className={styles.nameLine}><h2>{value(item.name)}</h2><Badge tt="none" size="lg" fw={500} color={item.status === "Active" ? "green" : "gray"} variant="light">{value(item.status)}</Badge><Badge tt="none" size="lg" fw={500} color="red" variant="light">{value(item.residentType)}</Badge></div><p>Resident ID: {value(item.code)}</p></div>
        </div>
        <div className={styles.actions}>
          {unitHref && <Button component={Link} href={unitHref} variant="default" className={styles.secondary} leftSection={<IconBuilding size={16} />}>View Unit</Button>}
          {unitId && item.status === "Active" && !!item.qrStatus && <ResidentQr key={id} id={id} name={value(item.name)} className={styles.secondary} />}
          <EditRecordButton resource="residents" row={item} className={styles.primary} leftSection={<IconEdit size={16} />}>Edit Profile</EditRecordButton>
        </div>
      </div>
      <div className={styles.metadata}><span><IconHome />Unit {value(item.unit)}</span><span><IconBuilding />{value(item.building)}</span><span><IconPhone />{value(item.phone)}</span><span><IconCalendar />Move-in: {date(item._raw.moveInDate)}</span><span><IconUsers />Household: {family.isLoading ? "…" : family.isError ? "Unavailable" : `${family.rows.length} ${family.rows.length === 1 ? "member" : "members"}`}</span></div>
    </header>
    <ResidentNavigation tabs={tabs} active={tab} onSelect={changeTab} />
    {tab === "overview" ? <>
      <StatisticCards cards={[
        { label: "Unpaid utility bills", value: summaryValue(bills.isLoading, bills.isError, pendingBills.length), description: "For the assigned unit" },
        { label: "Open service requests", value: summaryValue(requests.isLoading, requests.isError, openRequests.length), description: "Pending and in progress" },
        { label: "Today's visitors", value: summaryValue(visitors.isLoading, visitors.isError, todayVisitors.length), description: "Checked in today · Myanmar time" },
      ]} />
      {!!item._raw.masterValues?.length && <SectionCard title="Custom fields"><Fields entries={masterValueEntries(item._raw.masterValues)} /></SectionCard>}
      <div className={styles.grid}><SectionCard title="Recent activity" variant="detail" icon={<IconCalendar size={18} />} iconTone="pink" bodyClassName={styles.tableBody}><ResponsiveDataTable label="Recent activity" rows={sortRows(activities.slice(0, 8))} columns={activityColumns} rowKey={row => row.id} serialNumber={{ label: "No." }} sort={sort} onSort={changeSort} message={sourceMessage} /></SectionCard>
        <div className={styles.side}><SectionCard title="Billing overview" variant="detail" icon={<IconCash size={18} />} iconTone="pink"><div className={styles.billing}>{[["utility", "Utilities"], ["internet", "Internet"], ["entertainment", "Entertainment"]].map(([kind, label]) => <button type="button" key={kind} onClick={() => changeTab(kind)}><span>{label}</span><strong>{!unitId ? "No unit" : bills.isLoading ? "Loading…" : bills.isError ? "Unavailable" : `${pendingBills.filter(row => typeOfBill(row) === kind).length} unpaid`}</strong><span>View history ›</span></button>)}</div><p className={styles.note}>Based on utility bill types for this unit.</p></SectionCard>
          <SectionCard title="Household & residence" variant="detail" icon={<IconHome size={18} />} iconTone="pink"><div className={styles.household}><p><IconUsers />{family.isLoading ? "Loading family members…" : family.isError ? "Family members unavailable" : `${family.rows.length} ${family.rows.length === 1 ? "member" : "members"}`}</p><p><IconCalendar />Move-in: {date(item._raw.moveInDate)}</p><p><IconBuilding />{value(item.unit)} · {value(item.building)}</p><button type="button" onClick={() => changeTab("household")}>View household ›</button></div></SectionCard></div>
      </div><p className={styles.note}>Activity and bills are associated with the current unit and may include other occupants. Results are limited to 5,000 records per category.</p>
    </> : tab === "household" ? <SectionCard title="Family members" variant="detail" icon={<IconUsers size={18} />} iconTone="pink" bodyClassName={styles.tableBody}><ResponsiveDataTable label="Family members" rows={sortRows(family.rows)} rowKey={row => row.id} serialNumber={{ label: "No." }} sort={sort} onSort={changeSort} columns={[{ key: "name", label: "Name", sortKey: "name", render: row => <Link href={`/dashboard/residents/family/${encodeURIComponent(row.id)}`}>{value(row.name)}</Link> }, { key: "relation", label: "Relationship", sortKey: "relation", render: row => value(row.relation) }, { key: "phone", label: "Phone", sortKey: "phone", render: row => value(row.phone) }, { key: "status", label: "Status", sortKey: "status", render: row => value(row.status) }]} message={family.isLoading ? "Loading family members…" : family.isError ? "Family members could not be loaded." : !family.rows.length ? "No family members recorded." : undefined} /></SectionCard>
      : <SectionCard title={tabs.find(t => t.id === tab)?.label ?? "History"} variant="detail" icon={historyIcons[tab ?? ""]} iconTone="pink" bodyClassName={styles.tableBody}><ResponsiveDataTable label="History" rows={sortRows(history(tab ?? ""))} columns={activityColumns} rowKey={row => row.id} serialNumber={{ label: "No." }} sort={sort} onSort={changeSort} message={!unitId ? "No unit is assigned to this resident." : (tab === "requests" ? requests.isLoading : tab === "visitors" ? visitors.isLoading : bills.isLoading) ? "Loading history…" : (tab === "requests" ? requests.isError : tab === "visitors" ? visitors.isError : bills.isError) ? "History could not be loaded." : history(tab ?? "").length === 0 ? "No records found for this unit." : undefined} /><p className={`${styles.note} ${styles.tableNote}`}>History belongs to the assigned unit and may include other occupants.</p></SectionCard>}
    <div className={styles.remove}><Button data-page-action="delete" variant="subtle" color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleting(true)}>Remove Resident</Button></div>
    <ConfirmDeleteModal opened={deleting} onClose={() => setDeleting(false)} onConfirm={() => remove.mutate(id, { onSuccess: () => router.push("/dashboard/residents/directory") })} title="Remove resident?" message={`Remove ${value(item.name)} from the residents list?`} warning="Their bills and history stay on record." recordCode={item.code} recordName={item.name} confirmLabel="Remove Resident" cancelLabel="Cancel" closeLabel="Close modal" loading={remove.isPending} />
  </div>;
}
