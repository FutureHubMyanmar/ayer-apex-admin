import type { DashboardWidget } from "@/lib/dashboard-builder/schemas";
import { financeDashboards, operationalDashboards } from "@/lib/dashboard-builder/report-menu";
import { chart, dashboardConfig, kpi, reportConfigs } from "./configs";

function system(id: string, name: string, widgets: DashboardWidget[]) {
  return { id, name, revision: 1, config: dashboardConfig(name, widgets) };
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
  ...financeDashboards.map(({ id, key }) => {
    const config = reportConfigs[key];
    return { id, name: config.name, revision: 2, config };
  }),
  ...operationalDashboards.map(({ id, key }) => {
    const config = reportConfigs[key];
    return { id, name: config.name, revision: 2, config };
  }),
  system("system-operations", "Operations Overview", [
    occupancy, kpi("open", "Open requests", "management.maintenance", "open"),
    kpi("entries", "Visitor check-ins", "management.visitors", "checkIns"),
    kpi("deliveries", "Deliveries", "management.visitors", "deliveries"),
    visitors, chart("units", "Units by tower", "management.occupancy", "bar", ["occupied", "available"]),
    chart("service", "Maintenance by category", "management.maintenance", "table", ["requests", "open", "awaitingApproval", "completed"], 12),
  ]),
];
