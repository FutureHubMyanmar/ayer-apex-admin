"use client";
import { Paper, Text, Title } from "@mantine/core";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { chartSeries } from "@/lib/module-chart-series";
import type { ModuleChart, ModuleValues } from "@/lib/configured-modules";

import { chartSpan, defaultLayout, type DashboardLayout } from "@/lib/module-layout";
import type { CSSProperties } from "react";
import styles from "./module-layout.module.css";

const primary = "var(--mantine-primary-color-filled)";
const colors = [
  primary,
  "var(--mantine-color-teal-6)",
  "var(--mantine-color-violet-6)",
  "var(--mantine-color-orange-6)",
  "var(--mantine-color-blue-6)",
  "var(--mantine-color-pink-6)",
];

function Chart({
  chart,
  rows,
}: {
  chart: ModuleChart;
  rows: { state: string; values: ModuleValues }[];
}) {
  const data = chartSeries(chart, rows);
  if (!data.length)
    return (
      <Text size="sm" c="dimmed">
        No visible data for this chart.
      </Text>
    );
  const round = chart.kind === "pie" || chart.kind === "donut";
  if (
    round &&
    (data.some((d) => d.value < 0) || data.every((d) => d.value === 0))
  )
    return (
      <Text size="sm">
        Choose a bar or line chart to display negative or all-zero values.
      </Text>
    );
  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 3" vertical={false} />
      <XAxis dataKey="name" minTickGap={16} />
      <YAxis width={56} />
      <Tooltip />
    </>
  );
  const graph = round ? (
    <PieChart>
      <Pie
        data={data}
        dataKey="value"
        nameKey="name"
        innerRadius={chart.kind === "donut" ? "45%" : 0}
        outerRadius="75%"
      >
        {data.map((d, i) => (
          <Cell key={d.name} fill={colors[i % colors.length]} />
        ))}
      </Pie>
      <Tooltip />
      <Legend />
    </PieChart>
  ) : chart.kind === "radar" ? (
    <RadarChart data={data}>
      <PolarGrid />
      <PolarAngleAxis dataKey="name" />
      <Radar
        name={chart.title}
        dataKey="value"
        stroke={primary}
        fill={primary}
        fillOpacity={0.3}
      />
      <Tooltip />
    </RadarChart>
  ) : chart.kind === "line" ? (
    <LineChart data={data}>
      {axes}
      <Line
        dataKey="value"
        name={chart.title}
        stroke={primary}
        strokeWidth={2}
      />
    </LineChart>
  ) : chart.kind === "area" ? (
    <AreaChart data={data}>
      {axes}
      <Area
        dataKey="value"
        name={chart.title}
        stroke={primary}
        fill={primary}
        fillOpacity={0.25}
      />
    </AreaChart>
  ) : (
    <BarChart data={data}>
      {axes}
      <Bar dataKey="value" name={chart.title} fill={primary} />
    </BarChart>
  );
  return (
    <div className={styles.plot} aria-label={chart.title}>
      <ResponsiveContainer width="100%" height="100%">
        {graph}
      </ResponsiveContainer>
    </div>
  );
}
export function ModuleCharts({
  layout = defaultLayout,
  charts,
  rows,
}: {
  layout?: DashboardLayout;
  charts: ModuleChart[];
  rows: { state: string; values: ModuleValues }[];
}) {
  return (
    <div className={styles.chartGrid} data-layout={layout}>
      {charts.map((c, i) => (
        <Paper withBorder p="md" key={i} className={styles.chartCard} data-custom-span={c.span || undefined} style={{ "--chart-span": c.span ?? chartSpan(layout, i), height: c.height ?? 325 } as CSSProperties}>
          <Title order={3} mb="sm">
            {c.title}
          </Title>
          <Chart chart={c} rows={rows} />
        </Paper>
      ))}
    </div>
  );
}
