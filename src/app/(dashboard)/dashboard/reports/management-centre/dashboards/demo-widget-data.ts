import { dashboardCatalog } from "@/lib/dashboard-builder/catalog";
import { percentageFields } from "@/lib/dashboard-builder/display";
import type { DashboardWidget } from "@/lib/dashboard-builder/schemas";

const examples: Record<string, string[]> = {
  month: ["Jan", "Feb", "Mar", "Apr", "May"],
  week: ["Week 1", "Week 2", "Week 3", "Week 4", "Week 5"],
  day: ["Day 1", "Day 2", "Day 3", "Day 4", "Day 5"],
  tower: ["Tower A", "Tower B", "Tower C", "Tower D", "Tower E"],
  band: ["Current", "1–30 days", "31–60 days", "61–90 days", "Over 90 days"],
  type: ["Type A", "Type B", "Type C", "Type D", "Type E"],
  category: ["Category A", "Category B", "Category C", "Category D", "Category E"],
};

// Preview values illustrate the selected presentation; they are not report data.
export function demoWidgetResult(widget: DashboardWidget) {
  if (!("sourceKey" in widget)) return undefined;
  const source = dashboardCatalog[widget.sourceKey];
  const dimension = widget.type === "kpi" ? source.dimensions[0] : widget.dimension;
  const labels = examples[dimension] ?? ["A", "B", "C", "D", "E"];
  const rows = labels.map((label, index) => {
    const row: Record<string, string | number> = { [dimension]: label };
    source.measures.forEach((measure, measureIndex) => {
      const value = [48, 72, 55, 86, 64][(index + measureIndex) % 5];
      row[measure] = percentageFields.has(measure) ? value : value * (measureIndex + 1);
    });
    return row;
  });
  if (widget.type !== "kpi") {
    if (widget.reverse) rows.reverse();
    if (widget.rowLimit) rows.splice(widget.rowLimit);
  }
  return { status: "success", rows };
}
