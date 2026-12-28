import type { ModuleChart, ModuleValues } from "./configured-modules";

export function chartSeries(
  chart: ModuleChart,
  rows: { state: string; values: ModuleValues }[],
) {
  const groups = new Map<
    string,
    { count: number; sum: number; min: number; max: number }
  >();
  for (const row of rows) {
    const category =
      chart.group === "$state" ? row.state : row.values[chart.group];
    const label = String(category ?? "(Empty)");
    const value =
      chart.measure === "count" ? 1 : row.values[chart.valueField ?? ""];
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const group = groups.get(label) ?? {
      count: 0,
      sum: 0,
      min: value,
      max: value,
    };
    group.count++;
    group.sum += value;
    group.min = Math.min(group.min, value);
    group.max = Math.max(group.max, value);
    groups.set(label, group);
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([name, g]) => ({
      name,
      value:
        chart.measure === "average"
          ? g.sum / g.count
          : chart.measure === "minimum"
            ? g.min
            : chart.measure === "maximum"
              ? g.max
              : g.sum,
    }));
}
