import { dashboardConfigSchema, type DashboardWidget } from "@/lib/dashboard-builder/schemas";
import { dashboardCatalog } from "@/lib/dashboard-builder/catalog";

type Source = keyof typeof dashboardCatalog;
type Field<S extends Source> = (typeof dashboardCatalog)[S]["measures"][number];

function common(id: string, title: string, sourceKey: Source, w: number, color = "#147d72") {
  return {
    id, title, sourceKey, useGlobalFilters: true,
    appearance: { color, showLegend: true, showDataLabels: false, format: "number" as const },
    layout: { x: 0, y: 0, w, h: 4 },
  };
}

export function kpi<S extends Source>(id: string, title: string, source: S, measure: Field<S>, denominator?: Field<S>): DashboardWidget {
  return { ...common(id, title, source, 3), type: "kpi", measure, ...(denominator && { denominator }),
    aggregation: source === "management.monthly" ? "last" : "sum" };
}

export function chart<S extends Source>(id: string, title: string, source: S, type: "bar" | "line" | "table" | "donut",
  measures: Field<S>[], width = 6, color = "#316cd1"): Extract<DashboardWidget, { dimension: string }> {
  return { ...common(id, title, source, width, color), type, measures, dimension: dashboardCatalog[source].dimensions[0] };
}

export function dashboardConfig(name: string, widgets: DashboardWidget[], description = "") {
  const result = dashboardConfigSchema.safeParse({
    schemaVersion: 1, name, description,
    settings: { columns: 12, refreshSeconds: 0, defaultPeriod: "current-month", defaultTowerId: null, showFilters: true },
    widgets,
  });
  if (!result.success) {
    // Some dev-server loggers try to overwrite ZodError's getter-only message.
    const details = result.error.issues.map(issue => issue.path.join(".") + " " + issue.message);
    throw new Error(`Invalid dashboard "${name}" (${details.join(", ")})`);
  }
  return result.data;
}

const billing = [
  kpi("billed", "Billed", "management.monthly", "billed"),
  kpi("collected", "Collected on these bills", "management.monthly", "collected"),
  kpi("due", "Still due", "management.monthly", "outstanding"),
];
const collection = [...billing, kpi("rate", "Collection rate", "management.monthly", "collected", "billed")];

// Stable keys identify the original report even after its owner renames or archives it.
export const reportConfigs = {
  "financial-1-type": dashboardConfig("Revenue & Collection by Bill Type", [
    ...collection,
    { ...chart("types", "Top 10 bill types by revenue", "management.byType", "bar", ["billed", "collected"], 12), rowLimit: 10 },
    chart("detail", "Billing by bill type", "management.byType", "table", ["billed", "collected", "outstanding", "collectionRate"], 12),
  ], "Payments on mixed invoices are split in proportion to each line’s value."),
  "financial-2-monthly": dashboardConfig("Monthly Revenue Comparison", [
    ...billing, kpi("change", "Billing change", "management.monthly", "billingChange"),
    chart("trend", "Billed revenue and cash receipts", "management.monthly", "bar", ["billed", "cash"], 12),
    { ...chart("detail", "Monthly performance", "management.monthly", "table",
      ["billed", "billingChange", "cash", "collected", "outstanding"], 12), reverse: true },
  ], "Revenue follows the bill issue month. Cash receipts follow the payment month."),
  "financial-3-aging": dashboardConfig("Outstanding & Aging Analysis", [
    kpi("balance", "Outstanding", "management.aging", "outstanding"),
    kpi("overdue", "Overdue", "management.aging", "overdue"),
    kpi("oldest", "Over 90 days", "management.aging", "over90"),
    kpi("undated", "No due date", "management.aging", "undated"),
    chart("aging", "Outstanding by age", "management.aging", "bar", ["outstanding"], 6, "#b0163f"),
    chart("detail", "Balance by age", "management.aging", "table", ["bills", "outstanding", "share"]),
  ], "Balances are aged as of the reporting date. Bills without a due date are excluded from overdue balances."),
  "financial-4-tower": dashboardConfig("Tower-wise Financial Performance", [
    ...collection,
    { ...chart("towers", "Top 10 towers by revenue", "management.towers", "bar", ["billed", "collected"], 12),
      filters: [{ field: "bills", operator: "gt", value: 0 }], rowLimit: 10 },
    chart("detail", "Billing by tower", "management.towers", "table", ["bills", "billed", "collected", "outstanding", "collectionRate"], 12),
  ]),
  "operational-1-occupancy": dashboardConfig("Occupancy Analysis", [
    kpi("rate", "Occupancy rate", "management.occupancy", "occupied", "units"),
    kpi("occupied", "Occupied", "management.occupancy", "occupied"),
    kpi("available", "Available", "management.occupancy", "available"),
    kpi("other", "Other statuses", "management.occupancy", "other"),
    { ...chart("units", "Unit status in the 10 largest towers", "management.occupancy", "bar", ["occupied", "available", "other"], 12),
      filters: [{ field: "units", operator: "gt", value: 0 }], rowLimit: 10 },
    chart("detail", "Current occupancy by tower", "management.occupancy", "table", ["units", "occupied", "available", "other", "occupancyRate"], 12),
  ]),
  "operational-2-maintenance": dashboardConfig("Maintenance Performance", [
    kpi("requests", "Requests", "management.serviceSummary", "requests"),
    kpi("rate", "Completion rate", "management.serviceSummary", "completed", "requests"),
    kpi("open", "Open", "management.serviceSummary", "open"),
    kpi("schedules", "Preventive schedules (all towers only)", "management.serviceSummary", "preventiveSchedules"),
    { ...chart("categories", "10 busiest categories", "management.maintenance", "bar", ["completed", "open", "awaitingApproval"], 12), rowLimit: 10 },
    chart("detail", "Requests by category", "management.maintenance", "table",
      ["requests", "completed", "open", "awaitingApproval", "completionRate", "cost"], 12),
  ], "Requests opened in the reporting month, excluding cancelled requests, declined requests and VIP visits."),
  "operational-3-visitors": dashboardConfig("Visitor Statistics", [
    kpi("entries", "Check-ins", "management.visitors", "checkIns"),
    kpi("exits", "Check-outs", "management.visitors", "checkOuts"),
    kpi("passes", "Visitor passes", "management.visitors", "passes"),
    kpi("deliveries", "Deliveries", "management.visitors", "deliveries"),
    chart("traffic", "Daily visitor traffic", "management.visitors", "line", ["checkIns", "checkOuts", "deliveries"], 12),
    { ...chart("detail", "Daily traffic", "management.visitors", "table", ["checkIns", "checkOuts", "passes", "deliveries"], 12), reverse: true },
  ], "Visitor passes are counted on their start date, separately from check-ins."),
};
