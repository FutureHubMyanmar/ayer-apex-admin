"use client";

import { useState } from "react";
import { Button, Group, Image, Stack, Text } from "@mantine/core";
import { Bar, BarChart, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FurnishedFrame } from "@/components/three/penthouse-preview";
import { dashboardResources } from "@/lib/dashboard-builder/resources";
import type { DashboardWidget } from "@/lib/dashboard-builder/schemas";
import { calculateKpi, fieldLabel, formatDashboardValue, sortDashboardRows } from "@/lib/dashboard-builder/display";
import styles from "./workspace.module.css";

type Row = Record<string, string | number | null>;
type Result = { status: string; rows?: Row[] };
export type WidgetData = { widgets: Record<string, Result>; generatedAt: string; currency: string; buildings: { id: string; name: string }[] };

export const defaultChartColor = "#b7293c";
const seriesColors = ["#567693", "#ce8127", "#148777", "#7655a7", "#3282a0", "#9c5b36", "#708238"];

const compactNumber = new Intl.NumberFormat("en", { notation: "compact" }).format;

export function Widget({ widget, result, currency, inlineKpi = false, report = false }: {
  widget: DashboardWidget; result?: Result; currency: string; inlineKpi?: boolean; report?: boolean;
}) {
  if (widget.type === "resource") {
    const source = dashboardResources[widget.resource];
    return widget.display === "image"
      ? <Image src={source.asset + ".jpg"} alt={source.title} h={240} fit="contain" />
      : <div style={{ height: 280 }}><FurnishedFrame dashboard asset={source.asset} start={source.start}
          title={widget.title} loading="Loading floor plan…" /></div>;
  }
  if (widget.type === "text") return <Text>{widget.text}</Text>;
  if (!result) return <Text c="dimmed">Save to load data.</Text>;
  if (result.status !== "success") return <Text c="dimmed">{result.status === "restricted" ? "Restricted" : result.status === "empty" ? "No matching records" : "Unable to display widget"}</Text>;
  const rows = result.rows ?? [];
  if (widget.type === "kpi") {
    const value = calculateKpi(rows, widget.measure, widget.aggregation ?? "last", widget.denominator);
    const formatted = widget.denominator
      ? value === null ? "—" : value.toFixed(1) + "%"
      : formatDashboardValue(value, widget.measure, currency);
    return inlineKpi ? formatted : <Text fw={650} size="xl" className={styles.value}>{formatted}</Text>;
  }
  if (widget.type === "table") return <WidgetTable key={[widget.sourceKey, widget.dimension, ...widget.measures].join("|")}
    title={widget.title} rows={rows} columns={[widget.dimension, ...widget.measures]} currency={currency} />;
  // Keep user-selected chart colors. Older reports use the original default blue.
  const primary = report && widget.appearance.color === "#316cd1" ? defaultChartColor : widget.appearance.color;
  const color = (index: number) => index ? seriesColors[(index - 1) % seriesColors.length] : primary;
  if (widget.type === "donut") return <ResponsiveContainer width="100%" height={220}><PieChart>
    <Pie data={rows} dataKey={widget.measures[0]} nameKey={widget.dimension} innerRadius={48} outerRadius={80} fill={primary}>
      {rows.map((_, index) => <Cell key={index} fill={color(index)} />)}
    </Pie><Tooltip formatter={value => formatDashboardValue(value, widget.measures[0], currency)} />
    {widget.appearance.showLegend && <Legend />}
  </PieChart></ResponsiveContainer>;
  if (widget.type === "line") return <ResponsiveContainer width="100%" height={220}><LineChart data={rows}>
    <XAxis dataKey={widget.dimension} /><YAxis width={64} tickFormatter={compactNumber} /><Tooltip formatter={(value, name) => [formatDashboardValue(value, String(name), currency), fieldLabel(String(name))]} />
    {widget.appearance.showLegend && <Legend formatter={fieldLabel} />}
    {widget.measures.map((key, i) => <Line key={key} dataKey={key} stroke={color(i)} strokeWidth={2} />)}
  </LineChart></ResponsiveContainer>;
  return <ResponsiveContainer width="100%" height={220}><BarChart data={rows}>
    <XAxis dataKey={widget.dimension} /><YAxis width={64} tickFormatter={compactNumber} /><Tooltip formatter={(value, name) => [formatDashboardValue(value, String(name), currency), fieldLabel(String(name))]} />
    {widget.appearance.showLegend && <Legend formatter={fieldLabel} />}
    {widget.measures.map((key, i) => <Bar key={key} dataKey={key} fill={color(i)} radius={[5,5,0,0]} />)}
  </BarChart></ResponsiveContainer>;
}

function WidgetTable({ title, rows, columns, currency }: { title: string; rows: Row[]; columns: string[]; currency: string }) {
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<{ field: string; direction: "asc" | "desc" } | null>(null);
  const pages = Math.max(1, Math.ceil(rows.length / 10));
  const current = Math.min(page, pages - 1);
  const ordered = sort ? sortDashboardRows(rows, sort.field, sort.direction) : rows;
  return <Stack gap="xs">
    <div className={styles.tableScroll}><table className={styles.table} aria-label={title}>
      <thead><tr>{columns.map(key => <th key={key} scope="col" aria-sort={sort?.field === key ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
        <button type="button" className={styles.sortButton} onClick={() => {
          setSort(previous => ({ field: key, direction: previous?.field === key && previous.direction === "asc" ? "desc" : "asc" }));
          setPage(0);
        }}>{fieldLabel(key)}{sort?.field === key ? (sort.direction === "asc" ? " ↑" : " ↓") : ""}</button>
      </th>)}</tr></thead>
      <tbody>{ordered.slice(current * 10, current * 10 + 10).map((row, index) => <tr key={index}>{columns.map(key =>
        <td key={key}>{formatDashboardValue(row[key], key, currency)}</td>)}</tr>)}</tbody>
    </table></div>
    <Group gap="xs" justify="space-between">
      <Text size="xs">{rows.length} {rows.length === 1 ? "record" : "records"} · Page {current + 1} of {pages}</Text>
      <Group gap="xs"><Button size="compact-xs" variant="default" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Button>
        <Button size="compact-xs" variant="default" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Button></Group>
    </Group>
  </Stack>;
}
