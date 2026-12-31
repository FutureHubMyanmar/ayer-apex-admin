import { z } from "zod";
import { resourceIds } from "./resources";
import { maxSections, rowPatterns, slotIndex, templateIds } from "./templates";
import { dashboardCatalog } from "./catalog";

// Widget sources are deliberately enumerated. A browser cannot submit a query
// or choose a database field outside this catalog.
export const dashboardSources = [
  "management.monthly",
  "management.weekly",
  "management.aging",
  "management.byType",
  "management.towers",
  "management.occupancy",
  "management.maintenance",
  "management.serviceSummary",
  "management.visitors",
] as const;

export const dashboardLayoutSchema = z.object({
  x: z.number().int().min(0).max(11),
  y: z.number().int().min(0).max(1000),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(1).max(30),
}).strict().refine(layout => layout.x + layout.w <= 12, {
  message: "Widget extends beyond the grid",
});

const common = {
  id: z.string().min(1).max(100).regex(/^[a-zA-Z0-9_-]+$/),
  title: z.string().trim().min(1).max(120),
  layout: dashboardLayoutSchema,
};

const dataWidget = {
  ...common,
  sourceKey: z.enum(dashboardSources),
  useGlobalFilters: z.boolean(),
  filters: z.array(z.object({
    field: z.string().min(1).max(80),
    operator: z.enum(["eq", "neq", "contains", "gt", "gte", "lt", "lte"]),
    value: z.union([z.string().max(100), z.number().finite()]),
  }).strict()).max(8).optional(),
  appearance: z.object({
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    showLegend: z.boolean(),
    showDataLabels: z.boolean(),
    format: z.enum(["number", "currency", "percentage"]),
  }).strict(),
};

const chartWidget = <T extends "bar" | "line" | "donut" | "table">(type: T) =>
  z.object({
    ...dataWidget,
    type: z.literal(type),
    dimension: z.string().min(1).max(80),
    rowLimit: z.number().int().min(1).max(100).optional(),
    reverse: z.boolean().optional(),
    measures: z.array(z.string().min(1).max(80)).min(1).max(8),
  }).strict();

export const dashboardWidgetSchema = z.discriminatedUnion("type", [
  z.object({
    ...dataWidget, type: z.literal("kpi"), measure: z.string().min(1).max(80),
    aggregation: z.enum(["last", "sum"]).optional(),
    denominator: z.string().min(1).max(80).optional(),
  }).strict(),
  chartWidget("bar"),
  chartWidget("line"),
  chartWidget("donut"),
  chartWidget("table"),
  z.object({ ...common, type: z.literal("resource"), display: z.enum(["image", "iframe"]), resource: z.enum(resourceIds) }).strict(),
  z.object({ ...common, type: z.literal("text"), text: z.string().max(2000) }).strict(),
]);

export const dashboardConfigSchema = z.object({
  schemaVersion: z.literal(1),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(500),
  settings: z.object({
    columns: z.literal(12),
    template: z.enum(templateIds).optional(),
    customRows: z.array(z.enum(rowPatterns)).min(1).max(maxSections).optional(),
    refreshSeconds: z.union([z.literal(0), z.literal(30), z.literal(60), z.literal(300), z.literal(900)]),
    defaultPeriod: z.literal("current-month"),
    defaultTowerId: z.string().min(1).max(100).nullable(),
    showFilters: z.boolean(),
  }).strict(),
  widgets: z.array(dashboardWidgetSchema).max(maxSections),
}).strict().superRefine((config, ctx) => {
  const { template, customRows } = config.settings;
  if (customRows && (template !== "custom" || customRows.join("").length > maxSections)) {
    ctx.addIssue({ code: "custom", path: ["settings", "customRows"], message: "Choose a custom layout with up to 30 sections" });
    return;
  }
  const seen = new Set<string>();
  const occupied = new Set<number>();
  config.widgets.forEach((widget, index) => {
    if (seen.has(widget.id)) ctx.addIssue({ code: "custom", path: ["widgets", index, "id"], message: "Widget ID must be unique" });
    seen.add(widget.id);
    if (template) {
      const slot = slotIndex(template, widget.layout, customRows);
      if (slot < 0 || occupied.has(slot)) {
        ctx.addIssue({ code: "custom", path: ["widgets", index, "layout"], message: "Choose an available section in the selected layout" });
      }
      occupied.add(slot);
    }
    if (!("sourceKey" in widget)) return;
    const source = dashboardCatalog[widget.sourceKey];
    widget.filters?.forEach((filter, filterIndex) => {
      const dimensions: readonly string[] = source.dimensions;
      const measures: readonly string[] = source.measures;
      const textField = dimensions.includes(filter.field);
      const numberField = measures.includes(filter.field);
      const valid = textField
        ? typeof filter.value === "string" && ["eq", "neq", "contains"].includes(filter.operator)
        : numberField && typeof filter.value === "number" && filter.operator !== "contains";
      if (!valid) ctx.addIssue({ code: "custom", path: ["widgets", index, "filters", filterIndex], message: "Invalid field, operator or value for this source" });
    });
  });
});

export type DashboardConfig = z.infer<typeof dashboardConfigSchema>;
export type DashboardWidget = z.infer<typeof dashboardWidgetSchema>;
export type SummaryFilter = NonNullable<Extract<DashboardWidget, { type: "kpi" }>["filters"]>[number];
export type WidgetResultStatus = "success" | "empty" | "restricted" | "configuration_error" | "error";
