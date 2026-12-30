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

function kpi<S extends Source>(id: string, title: string, source: S, measure: Field<S>, denominator?: Field<S>): DashboardWidget {
  return { ...common(id, title, source, 3), type: "kpi", measure, denominator,
    aggregation: source === "management.monthly" ? "last" : "sum" };
}

function chart<S extends Source>(id: string, title: string, source: S, type: "bar" | "line" | "table" | "donut",
  measures: Field<S>[], width = 6, color = "#316cd1"): DashboardWidget {
  return { ...common(id, title, source, width, color), type, measures, dimension: dashboardCatalog[source].dimensions[0] };
}

function system(id: string, name: string, widgets: DashboardWidget[]) {
  const config = dashboardConfigSchema.parse({
    schemaVersion: 1, name, description: "",
    settings: { columns: 12, refreshSeconds: 0, defaultPeriod: "current-month", defaultTowerId: null, showFilters: true },
    widgets,
  });
  return { id, name, revision: 1, config };
}

const billed = kpi("billed", "Billed this month", "management.monthly", "billed");
const cash = kpi("cash", "Cash received", "management.monthly", "cash");
const outstanding = kpi("balance", "Outstanding balance", "management.aging", "outstanding");
const occupancy = kpi("occupancy", "Occupancy today", "management.occupancy", "occupied", "units");
const monthly = chart("billing", "Billing and collections", "management.monthly", "bar", ["billed", "collected"]);
const visitors = chart("traffic", "Daily visitor traffic", "management.visitors", "line", ["checkIns", "checkOuts"]);

// System IDs are reserved. No user draft or submitted configuration can replace these definitions.
export const systemDashboards = [
  system("system-executive", "Executive Overview", [
    billed, cash, outstanding, occupancy, monthly, visitors,
    chart("towers", "Billing by tower", "management.towers", "table", ["bills", "billed", "collected", "outstanding"], 12),
  ]),
  system("system-finance", "Financial Performance", [
    billed, kpi("collected", "Collected on these bills", "management.monthly", "collected"), cash, outstanding,
    monthly, chart("aging", "Outstanding by age", "management.aging", "donut", ["outstanding"], 6, "#147d72"),
    chart("types", "Billing by type", "management.byType", "table", ["bills", "billed", "collected", "outstanding"], 12),
  ]),
  system("system-operations", "Operations Overview", [
    occupancy, kpi("open", "Open requests", "management.maintenance", "open"),
    kpi("entries", "Visitor check-ins", "management.visitors", "checkIns"),
    kpi("deliveries", "Deliveries", "management.visitors", "deliveries"),
    visitors, chart("units", "Units by tower", "management.occupancy", "bar", ["occupied", "available"]),
    chart("service", "Maintenance by category", "management.maintenance", "table", ["requests", "open", "awaitingApproval", "completed"], 12),
  ]),
];
