"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ActionIcon, Alert, Button, Group, Select, Skeleton, Stack, Text, Title } from "@mantine/core";
import { MonthPickerInput } from "@mantine/dates";
import { IconBuildingSkyscraper, IconCalendarMonth, IconCalendarOff, IconHourglassHigh, IconRefresh } from "@tabler/icons-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReactNode } from "react";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { ListExportButtons } from "@/components/crud/list-export-buttons";
import { OverviewCards, type OverviewCardData } from "@/components/dashboard/overview-cards";
import { api } from "@/lib/client/api";
import { appDayjs, fromPickerDate, toPickerDate } from "@/lib/date-time";
import { menuDashboards } from "@/lib/menu-dashboards";
import { useTranslation } from "@/hooks/useTranslation";
import type { ManagementReport } from "@/lib/server/management-report";
import s from "./management.module.css";

export type Data = ManagementReport;
export const number = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const percent = (a: number, b: number) => b ? (100 * a / b).toFixed(1) + "%" : "—";
export const monthLabel = (month: string) => appDayjs(month + "-01").format("MMM YYYY");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function ReportFrame({ children, reportTabs }: {
  children: (data: Data, scope: string, query: string) => ReactNode;
  reportTabs?: (data: Data) => ReactNode;
}) {
  const pathname = usePathname();
  const { lang } = useTranslation();
  const title = menuDashboards.reports.links?.find(page => page.href === pathname)?.label[lang === "mm" ? 1 : 0] ?? "Management Centre";
  const router = useRouter();
  const params = useSearchParams();
  const current = appDayjs().format("YYYY-MM");
  const month = params.get("month") || current;
  const tower = params.get("tower") || "";
  const query = new URLSearchParams({ month, tower }).toString();
  const change = (next: { month?: string; tower?: string }) =>
    router.replace(pathname + "?" + new URLSearchParams({ month, tower, ...next }), { scroll: false });
  const report = useQuery({
    queryKey: ["management-centre", month, tower],
    queryFn: ({ signal }) => api<Data>("/api/reports/management-centre?" + query, { signal }),
    retry: false, staleTime: 30000,
  });
  const data = report.data;
  const validMonth = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(month) && month <= current;
  const scope = data ? (data.buildings.find(b => b.id === tower)?.name ?? "All towers") + " · " + data.end + " · " + data.currency : "";
  return <Stack gap="md" className={s.frame}>
    <VisitorBreadcrumb />
    <Group justify="space-between" gap="sm">
      <Title order={1}>{title}</Title>
      <Group gap="xs" className={s.filters}>
        <MonthPickerInput aria-label="Reporting month" leftSection={<IconCalendarMonth size={17} />}
          valueFormat="MMM YYYY" value={validMonth ? toPickerDate(month + "-01") : null}
          minDate={new Date(1900, 0, 1)} maxDate={toPickerDate(current + "-01")}
          onChange={date => date && change({ month: appDayjs(fromPickerDate(date)).format("YYYY-MM") })} />
        <Select leftSection={<IconBuildingSkyscraper size={17} />} aria-label="Tower" searchable allowDeselect={false}
          value={tower} data={[{ value: "", label: "All towers" }, ...(data?.buildings ?? []).map(b => ({ value: b.id, label: b.name }))]}
          onChange={value => change({ tower: value ?? "" })} />
        <ActionIcon aria-label="Refresh reports" variant="default" size={38} radius="md" loading={report.isFetching}
          onClick={() => report.refetch()}><IconRefresh size={18} /></ActionIcon>
      </Group>
    </Group>
    {data && reportTabs?.(data)}
    {report.isError ? <Alert color="red" title="Unable to load reports">
      {report.error.message} <Button variant="subtle" size="compact-sm" onClick={() => router.replace(pathname)}>Reset filters</Button>
    </Alert> : !data ? <Skeleton height={290} /> : <>
      <Group justify="space-between" gap={4}>
        <Text size="sm" fw={500}>{appDayjs(data.end).format(data.end.endsWith("-01") ? "D MMM YYYY" : "1–D MMM YYYY")} · {data.currency}</Text>
        <Text c="dimmed" size="xs">Updated {appDayjs(data.generatedAt).format("D MMM YYYY, HH:mm")} MMT</Text>
      </Group>
      {children(data, scope, query)}
    </>}
  </Stack>;
}

export function Metrics({ items }: { items: [string, string | number, string][] }) {
  const icons: Record<string, string> = {
    "Billed this period": "invoices", Billed: "invoices",
    "Collected on these bills": "payments", Collected: "payments", "Cash received": "payments",
    Outstanding: "expenses", "Still due": "expenses", Overdue: "late-fees",
    "Occupancy today": "buildings", "Occupancy rate": "buildings", Occupied: "residents", Available: "units", "Other statuses": "units",
    "Billing change": "financial-reports", "Collection rate": "financial-reports", Requests: "maintenance-requests", "Completion rate": "work-orders", Open: "work-orders", "Preventive schedules": "preventive-tasks",
    "Check-ins": "visitors", "Check-outs": "visitors", "Visitor passes": "visitor-passes", Deliveries: "deliveries",
  };
  const colors: NonNullable<OverviewCardData["iconColor"]>[] = ["blue", "green", "purple", "amber"];
  return <OverviewCards showChevron cards={items.map(([label, value, description], index) => ({
    id: icons[label], iconColor: colors[index % colors.length], label,
    icon: label === "Over 90 days" ? IconHourglassHigh : label === "No due date" ? IconCalendarOff : undefined,
    value: typeof value === "number" ? number(value) : value, description,
  }))} />;
}

export function ReportTabs({ names, active, onChange }: { names: string[]; active: string; onChange: (name: string) => void }) {
  return <>
    <Select className={s.reportSelect} aria-label="Choose report" data={names} value={active}
      allowDeselect={false} onChange={name => name && onChange(name)} />
    <Group className={s.tabs} gap={6} role="group" aria-label="Choose report">
      {names.map(name => <button key={name} type="button" aria-pressed={name === active}
        onClick={() => onChange(name)}>{name}</button>)}
    </Group>
  </>;
}

type Row = Record<string, string | number>;
export const blue = "#4266a3", teal = "#148777", red = "#b0163f", amber = "#ce8127";
type Series = [key: string, label: string, color: string];
export function Chart({ title, note, rows, axis, series }: {
  title: string; note: string; rows: Row[]; axis: string; series: Series[];
}) {
  const empty = !rows.some(row => series.some(([key]) => row[key]));
  return <section className={s.panel}>
    <Group justify="space-between" gap="xs">
      <h2>{title}</h2>
      <Group gap="md">{series.map(([key, label, color]) =>
        <span className={s.legend} key={key}><i style={{ background: color }} />{label}</span>)}</Group>
    </Group>
    <p>{note}</p>
    {empty ? <div className={s.empty}>No activity for this selection</div> :
      <ResponsiveContainer width="100%" height={245}>
        <BarChart data={rows} margin={{ top: 12, bottom: 2, left: 0, right: 8 }} accessibilityLayer>
          <CartesianGrid vertical={false} stroke="#e9edf2" />
          <XAxis dataKey={axis} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} minTickGap={14} tickMargin={10}
            tickFormatter={v => String(v).length > 16 ? String(v).slice(0, 15) + "…" : String(v)} />
          <YAxis width={55} tickFormatter={v => compact.format(v)} axisLine={false} tickLine={false} tick={{ fontSize: 12 }} allowDecimals={false} />
          <Tooltip cursor={{ fill: "#f5f6fa" }} formatter={value => number(Number(value))} contentStyle={{ borderRadius: 10, fontSize: 13 }} />
          {series.map(([key, label, color]) => <Bar key={key} dataKey={key} name={label} fill={color} radius={[4,4,0,0]} maxBarSize={40} isAnimationActive={false} />)}
        </BarChart>
      </ResponsiveContainer>}
  </section>;
}

export function Records({ title, scope, rows, columns, serviceSummary }: {
  serviceSummary?: { from: string; to: string; tower: string };
  title: string; scope: string; rows: Row[]; columns: Record<string, string>;
}) {
  const keys = Object.keys(columns);
  const exportRows = rows.map(row => Object.fromEntries(keys.map(k => [columns[k], row[k]])));
  return <section className={s.records}>
    <Group justify="space-between" px="md" py="sm">
      <h2>{title}</h2>
      <ListExportButtons title={title + " · " + scope} source={{ rows: exportRows, columns: Object.values(columns), serviceSummary }} />
    </Group>
    <div className={s.scroll}>
      <table aria-label={title}>
        <thead><tr>{keys.map(key => <th scope="col" key={key}>{columns[key]}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{keys.map(key =>
          <td key={key}>{typeof row[key] === "number" ? number(row[key]) : row[key]}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {!rows.length && <Text size="sm" c="dimmed" ta="center" p="lg">No matching records</Text>}
  </section>;
}
