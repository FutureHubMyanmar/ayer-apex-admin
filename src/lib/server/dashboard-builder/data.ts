import type { Session } from "next-auth";
import type { ManagementReport } from "../management-report";
import { canManageServices } from "@/lib/service-permissions";
import type { DashboardConfig, SummaryFilter } from "@/lib/dashboard-builder/schemas";
import { dashboardCatalog } from "@/lib/dashboard-builder/catalog";
import { applySummaryFilters, validSummaryFilters } from "@/lib/dashboard-builder/filters";
import { managementReport } from "../management-report";

type SourceKey = keyof typeof dashboardCatalog;
type Source = { permission: string; rows: (report: ManagementReport) => Record<string, unknown>[] };

function percent(value: number, total: number) {
  return total ? value / total * 100 : null;
}

function withCollectionRate(row: { billed: number; collected: number }) {
  return { ...row, collectionRate: percent(row.collected, row.billed) };
}

// Compute rates against the full report scope before applying widget-specific filters.
const sources: Record<SourceKey, Source> = {
  "management.monthly": { permission: "billing", rows: r => r.monthly.map((row, i) => {
    const prior = r.monthly[i - 1]?.billed;
    return { ...row, billingChange: prior ? percent(row.billed - prior, prior) : null };
  }) },
  "management.weekly": { permission: "billing", rows: r => r.weekly },
  "management.aging": { permission: "billing", rows: r => r.aging.map(row => ({
    ...row, share: percent(row.outstanding, r.outstanding),
    overdue: row.id === "current" || row.id === "undated" ? 0 : row.outstanding,
    over90: row.id === "90-plus" ? row.outstanding : 0,
    undated: row.id === "undated" ? row.outstanding : 0,
  })) },
  "management.byType": { permission: "billing", rows: r => r.byType.map(withCollectionRate) },
  "management.towers": { permission: "billing", rows: r => r.towers.map(withCollectionRate) },
  "management.occupancy": { permission: "property", rows: r => r.occupancy.map(row => ({
    ...row, occupancyRate: percent(row.occupied, row.units),
  })).sort((a, b) => b.units - a.units) },
  "management.maintenance": { permission: "maintenance", rows: r => (r.maintenance ?? []).map(row => ({
    ...row, completionRate: percent(row.completed, row.requests),
  })) },
  "management.serviceSummary": { permission: "maintenance", rows: r => {
    const rows = r.maintenance;
    if (!rows || !r.end) return [];
    const sum = (key: "requests" | "completed" | "open") => rows.reduce((n, row) => n + row[key], 0);
    return [{ month: r.end.slice(0, 7), requests: sum("requests"), completed: sum("completed"),
      open: sum("open"), preventiveSchedules: r.preventiveSchedules }];
  } },
  "management.visitors": { permission: "visitors", rows: r => r.visitors },
};

export function canReadDashboardSource(session: Session, key: SourceKey) {
  const permission = sources[key].permission;
  return session.user.active && session.user.permissions?.includes("reports") &&
    session.user.permissions.includes(permission) && (permission !== "maintenance" || canManageServices(session));
}

export function resolveWidgetData(session: Session, report: ManagementReport, sourceKey: string, fields: string[], filters: SummaryFilter[] = []) {
  if (!Object.prototype.hasOwnProperty.call(sources, sourceKey)) return { status: "configuration_error" as const };
  const key = sourceKey as SourceKey;
  const catalog = dashboardCatalog[key];
  const allowed: string[] = [...catalog.dimensions, ...catalog.measures];
  if (fields.some(field => !allowed.includes(field)) || !validSummaryFilters(key, filters)) {
    return { status: "configuration_error" as const };
  }
  if (!canReadDashboardSource(session, key)) return { status: "restricted" as const };
  const rows = applySummaryFilters(sources[key].rows(report), filters).map(record =>
    Object.fromEntries(fields.map(field => [field, record[field]])));
  return { status: rows.length ? "success" as const : "empty" as const, rows };
}

export function projectDashboard(session: Session, config: DashboardConfig, report: ManagementReport) {
  const widgets = Object.fromEntries(config.widgets.filter(w => "sourceKey" in w).map(widget => {
    const fields = widget.type === "kpi"
      ? [widget.measure, ...(widget.denominator ? [widget.denominator] : [])]
      : [widget.dimension, ...widget.measures];
    const result = resolveWidgetData(session, report, widget.sourceKey, [...new Set(fields)], widget.filters);
    if (widget.type !== "kpi" && result.rows) {
      if (widget.reverse) result.rows.reverse();
      if (widget.rowLimit) result.rows = result.rows.slice(0, widget.rowLimit);
    }
    return [widget.id, result];
  }));
  return { generatedAt: report.generatedAt, currency: report.currency, buildings: report.buildings, widgets };
}

export async function dashboardWidgetData(session: Session, config: DashboardConfig, input: { month: string; tower: string; export?: "1" }) {
  return projectDashboard(session, config, await managementReport(session, input));
}
