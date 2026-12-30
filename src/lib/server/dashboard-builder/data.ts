import type { Session } from "next-auth";
import type { ManagementReport } from "../management-report";
import { canManageServices } from "@/lib/service-permissions";
import type { DashboardConfig, SummaryFilter } from "@/lib/dashboard-builder/schemas";
import { dashboardCatalog } from "@/lib/dashboard-builder/catalog";
import { applySummaryFilters, validSummaryFilters } from "@/lib/dashboard-builder/filters";
import { managementReport } from "../management-report";

type Source = { permission: string; fields: readonly string[]; rows: (report: ManagementReport) => unknown[] };

// Only these server-owned projections may leave the report service.
const sources: Record<string, Source> = {
  "management.monthly": { permission: "billing", fields: ["month", "bills", "billed", "collected", "outstanding", "cash"], rows: r => r.monthly },
  "management.weekly": { permission: "billing", fields: ["week", "bills", "billed", "collected", "outstanding"], rows: r => r.weekly },
  "management.aging": { permission: "billing", fields: ["band", "bills", "outstanding"], rows: r => r.aging },
  "management.byType": { permission: "billing", fields: ["type", "bills", "billed", "collected", "outstanding"], rows: r => r.byType },
  "management.towers": { permission: "billing", fields: ["tower", "bills", "billed", "collected", "outstanding"], rows: r => r.towers },
  "management.occupancy": { permission: "property", fields: ["tower", "units", "occupied", "available", "other"], rows: r => r.occupancy },
  "management.maintenance": { permission: "maintenance", fields: ["category", "requests", "completed", "awaitingApproval", "open", "cost"], rows: r => r.maintenance ?? [] },
  "management.visitors": { permission: "visitors", fields: ["day", "checkIns", "checkOuts", "passes", "deliveries"], rows: r => r.visitors },
};

export function resolveWidgetData(session: Session, report: ManagementReport, sourceKey: string, fields: string[], filters: SummaryFilter[] = []) {
  const source = sources[sourceKey];
  if (!source || !Object.prototype.hasOwnProperty.call(dashboardCatalog, sourceKey) ||
      fields.some(field => !source.fields.includes(field)) ||
      !validSummaryFilters(sourceKey as keyof typeof dashboardCatalog, filters)) return { status: "configuration_error" as const };
  if (!session.user.active || !session.user.permissions?.includes("reports") ||
      !session.user.permissions.includes(source.permission) ||
      (sourceKey === "management.maintenance" && !canManageServices(session))) {
    return { status: "restricted" as const };
  }
  const records = source.rows(report) as Record<string, unknown>[];
  const rows = applySummaryFilters(records, filters).map(record =>
    Object.fromEntries(fields.map(field => [field, record[field]])));
  return { status: rows.length ? "success" as const : "empty" as const, rows };
}

export async function dashboardWidgetData(session: Session, config: DashboardConfig, input: { month: string; tower: string; export?: "1" }) {
  const report = await managementReport(session, input);
  const widgets = Object.fromEntries(config.widgets.filter(w => "sourceKey" in w).map(widget => {
    const fields = widget.type === "kpi"
      ? [widget.measure, ...(widget.denominator ? [widget.denominator] : [])]
      : [widget.dimension, ...widget.measures];
    return [widget.id, resolveWidgetData(session, report, widget.sourceKey, [...new Set(fields)], widget.filters)];
  }));
  return { generatedAt: report.generatedAt, currency: report.currency, buildings: report.buildings, widgets };
}
