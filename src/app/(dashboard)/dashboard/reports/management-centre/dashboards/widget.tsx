"use client";

import { useState } from "react";
import { Button, Group, Image, Stack, Text } from "@mantine/core";
import { Bar, BarChart, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FurnishedFrame } from "@/components/three/penthouse-preview";
import { dashboardResources } from "@/lib/dashboard-builder/resources";
import type { DashboardWidget } from "@/lib/dashboard-builder/schemas";
import { calculateKpi, fieldLabel, formatDashboardValue, sortDashboardRows } from "@/lib/dashboard-builder/display";
import styles from "./workspace.module.css";

type Result = { status: string; rows?: Record<string, string | number>[] };
export type WidgetData = { widgets: Record<string, Result>; generatedAt: string; currency: string; buildings: { id: string; name: string }[] };

const seriesColors = ["#179b83", "#ce8127", "#b0163f", "#7655a7", "#3282a0", "#9c5b36", "#708238"];

const compactNumber = new Intl.NumberFormat("en", { notation: "compact" }).format;

export function Widget({ widget, result, currency }: { widget: DashboardWidget; result?: Result; currency: string }) {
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
    return <Text fw={650} size="xl" className={styles.value}>{widget.denominator
      ? value === null ? "—" : value.toFixed(1) + "%"
      : formatDashboardValue(value, widget.measure, currency)}</Text>;
  }
  if (widget.type === "table") return <WidgetTable key={[widget.sourceKey, widget.dimension, ...widget.measures].join("|")}
    title={widget.title} rows={rows} columns={[widget.dimension, ...widget.measures]} currency={currency} />;
  if (widget.type === "donut") return <div style={{ height: 220 }}><ResponsiveContainer width="100%" height="100%"><PieChart>
    <Pie data={rows} dataKey={widget.measures[0]} nameKey={widget.dimension} innerRadius={48} outerRadius={80} fill={widget.appearance.color}>
      {rows.map((_, index) => <Cell key={index} fill={index === 0 ? widget.appearance.color : seriesColors[(index - 1) % seriesColors.length]} />)}
    </Pie><Tooltip formatter={value => formatDashboardValue(value, widget.measures[0], currency)} />
    {widget.appearance.showLegend && <Legend />}
  </PieChart></ResponsiveContainer></div>;
  if (widget.type === "line") return <div style={{ height: 220 }}><ResponsiveContainer width="100%" height="100%"><LineChart data={rows}>
    <XAxis dataKey={widget.dimension} /><YAxis width={64} tickFormatter={compactNumber} /><Tooltip formatter={(value, name) => [formatDashboardValue(value, String(name), currency), fieldLabel(String(name))]} />
    {widget.appearance.showLegend && <Legend formatter={fieldLabel} />}
    {widget.measures.map((key, i) => <Line key={key} dataKey={key} stroke={i ? seriesColors[(i - 1) % seriesColors.length] : widget.appearance.color} />)}
  </LineChart></ResponsiveContainer></div>;
  return <div style={{ height: 220 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={rows}>
    <XAxis dataKey={widget.dimension} /><YAxis width={64} tickFormatter={compactNumber} /><Tooltip formatter={(value, name) => [formatDashboardValue(value, String(name), currency), fieldLabel(String(name))]} />
    {widget.appearance.showLegend && <Legend formatter={fieldLabel} />}
    {widget.measures.map((key, i) => <Bar key={key} dataKey={key} fill={i ? seriesColors[(i - 1) % seriesColors.length] : widget.appearance.color} />)}
  </BarChart></ResponsiveContainer></div>;
}

function WidgetTable({ title, rows, columns, currency }: { title: string; rows: Record<string, string | number>[]; columns: string[]; currency: string }) {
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
      <Text size="xs">{rows.length} records · Page {current + 1} of {pages}</Text>
      <Group gap="xs"><Button size="compact-xs" variant="default" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</Button>
        <Button size="compact-xs" variant="default" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</Button></Group>
    </Group>
  </Stack>;
}
