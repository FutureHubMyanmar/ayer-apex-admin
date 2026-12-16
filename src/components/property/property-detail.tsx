"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Badge, Button, Tabs } from "@mantine/core";
import { IconBed, IconChevronRight, IconEdit, IconHome, IconRulerMeasure } from "@tabler/icons-react";
import { PageHeading } from "@/components/admin-ui/page-heading";
import { StatisticCards, type StatisticCard } from "@/components/admin-ui/statistic-cards";
import { ResponsiveDataTable, type DataTableSort } from "@/components/admin-ui/responsive-data-table";
import { EditRecordButton } from "@/components/crud/edit-record-button";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useResourceList, type ResourceRow } from "@/lib/client/use-resource";
import styles from "./property-detail.module.css";

export const text = (v: unknown) => v == null || v === "" || v === "-" ? "—" : String(v);
const statusColor = (v: unknown) => /occupied|active|complete|paid/i.test(String(v)) && !/unpaid|inactive/i.test(String(v)) ? "green" : /available|vacant/i.test(String(v)) ? "red" : /maintenance|pending|progress/i.test(String(v)) ? "orange" : "gray";

const names = { floors: "Floor", buildings: "Building", units: "Unit", facilities: "Facility" };

export function PropertyDetail({ resource, item, label, subtitle, actions, cards, tabs, tab, onChange, children, title }: {
  resource: keyof typeof names;
  item: ResourceRow;
  label: string;
  subtitle: ReactNode;
  actions?: ReactNode;
  cards: StatisticCard[];
  tabs: { id: string; label: string }[];
  tab: string;
  onChange: (tab: string) => void;
  children: ReactNode;
  title?: string;
}) {
  const name = names[resource];
  return <div className={styles.page}>
    <PageHeading
      breadcrumb={<VisitorBreadcrumb items={[
        { label: "Property", href: "/dashboard/overview/property" },
        { label: name + " List", href: "/dashboard/" + resource },
        { label },
      ]} />}
      title={title ?? name + " Details"}
      subtitle={subtitle}
      action={<div className={styles.headerActions}>
        {actions}
        <EditRecordButton resource={resource} row={item} variant="light" color="#b0163f" leftSection={<IconEdit size={16} />}>Edit {name}</EditRecordButton>
      </div>}
    />
    <StatisticCards cards={cards} />
    <Tabs value={tab} onChange={value => value && onChange(value)} color="#b0163f" classNames={{ list: styles.tabList, tab: styles.tab }}>
      <Tabs.List>{tabs.map(entry => <Tabs.Tab key={entry.id} value={entry.id}>{entry.label}</Tabs.Tab>)}</Tabs.List>
    </Tabs>
    {children}
  </div>;
}

export function PropertyLink({ resource, id, label }: { resource: string; id?: string; label: unknown }) {
  return id ? <Link className={styles.building} href={`/dashboard/${resource}/${encodeURIComponent(id)}`}>{text(label)}</Link> : <>{text(label)}</>;
}

export function Fields({ entries }: { entries: [string, ReactNode][] }) {
  return <dl className={styles.fields}>{entries.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value == null || value === "" || value === "-" ? "—" : value}</dd></div>
  )}</dl>;
}

export function RoomGrid({ units, showFloor = false }: { units: ResourceRow[]; showFloor?: boolean }) {
  return <div className={styles.rooms}>{units.map(unit => <Link key={unit.id} href={`/dashboard/units/${encodeURIComponent(unit.id)}`} className={styles.room}>
          <div className={styles.roomTitle}><IconHome size={20} /><strong>{text(unit.unitNumber)}</strong><IconChevronRight size={16} /></div>
          {showFloor && <span>{text(unit.floorName)} · {text(unit.type)}</span>}
          {unit.resident && unit.resident !== "-" && <span className={styles.resident}>{unit.resident}</span>}
          <span><IconBed size={17} />{unit.bedrooms == null ? "—" : `${unit.bedrooms} ${Number(unit.bedrooms) === 1 ? "bedroom" : "bedrooms"}`}</span>
          <span><IconRulerMeasure size={17} />{text(unit.area)}</span>
          <Badge color={statusColor(unit.status)} variant="light">{text(unit.status)}</Badge>
        </Link>)}</div>;
}

type Column = [key: string, label: string, render?: (row: ResourceRow) => ReactNode];

export function RelatedRecords({ resource, filters, columns, title, icon, actions, note }: {
  resource: string;
  filters: Record<string, string>;
  columns: Column[];
  title: string;
  icon: ReactNode;
  actions?: ReactNode;
  note?: string;
}) {
  const list = useResourceList(resource, filters);
  const [sort, setSort] = useState<DataTableSort | null>(null);
  const [page, setPage] = useState(1);
  const rows = sort ? [...list.rows].sort((a, b) => {
    const value = (row: ResourceRow) => row._raw[sort.key] ?? row[sort.key] ?? "";
    const order = typeof value(a) === "number" && typeof value(b) === "number"
      ? value(a) - value(b)
      : String(value(a)).localeCompare(String(value(b)), undefined, { numeric: true });
    return sort.direction === "asc" ? order : -order;
  }) : list.rows;
  const pageSize = 10;
  const totalPages = Math.ceil(rows.length / pageSize);
  const current = Math.max(1, Math.min(page, totalPages));
  const message = list.isLoading ? "Loading records…" : list.isError
    ? <>Could not load records. <Button variant="subtle" onClick={() => void list.refetch()}>Try again</Button></>
    : !rows.length ? "No matching records." : undefined;
  return <SectionCard title={title} variant="detail" iconTone="pink" icon={icon} actions={actions} bodyClassName={styles.tableBody}>
    <ResponsiveDataTable<ResourceRow> label={title} rowKey={row => row.id} serialNumber={{ label: "No." }}
      rows={rows.slice((current - 1) * pageSize, current * pageSize)} message={message}
      columns={columns.map(([key, label, render]) => ({
        key, label, sortKey: render && key === "view" ? undefined : key,
        render: render ?? ((row: ResourceRow) => key === "status"
          ? <Badge color={statusColor(row.status)} variant="light">{text(row.status)}</Badge> : text(row[key])),
      }))}
      sort={sort} onSort={key => {
        setSort({ key, direction: sort?.key === key && sort.direction === "asc" ? "desc" : "asc" });
        setPage(1);
      }}
      pagination={totalPages > 1 ? {
        page: current, totalPages, pageSize, onChange: setPage, label: title + " pages",
        previousLabel: "Previous", nextLabel: "Next", pageLabel: n => "Page " + n,
      } : undefined}
    />
    {note && <p className={`${styles.note} ${styles.tableNote}`}>{note}</p>}
    {rows.length >= 5000 && <p className={styles.tableNote}>Showing the first 5,000 records.</p>}
  </SectionCard>;
}
