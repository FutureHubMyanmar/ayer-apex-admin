import ExcelJS from "exceljs";
import { calculateKpi, fieldLabel } from "@/lib/dashboard-builder/display";
import type { DashboardConfig } from "@/lib/dashboard-builder/schemas";
import type { dashboardWidgetData } from "./data";

type Data = Awaited<ReturnType<typeof dashboardWidgetData>>;
type Cell = string | number;
type Section = { title: string; columns: string[]; rows: Cell[][] };

/** Prevent spreadsheet programs from treating user-supplied text as a formula. */
export function safeSpreadsheetText(value: string): string {
  return /^[\t\r\n]|^\s*[=+@-]/.test(value) ? "'" + value : value;
}

export function exportSections(config: DashboardConfig, data: Data): Section[] {
  const sections: Section[] = [];
  for (const widget of config.widgets) {
    if (widget.type === "resource") continue;
    if (widget.type === "text") {
      sections.push({ title: widget.title, columns: ["Text"], rows: [[widget.text]] });
      continue;
    }
    const result = data.widgets[widget.id];
    if (!result || (result.status !== "success" && result.status !== "empty")) continue;
    const rows = "rows" in result ? result.rows : [];
    const filters = widget.filters?.length
      ? " · Summary filters: " + widget.filters.map(filter => fieldLabel(filter.field) + " " + filter.operator + " " + filter.value).join(" AND ")
      : "";
    const title = widget.title + filters;
    if (widget.type === "kpi") {
      const value = calculateKpi(rows, widget.measure, widget.aggregation ?? "last", widget.denominator);
      sections.push({ title, columns: [widget.denominator ? "Value (%)" : fieldLabel(widget.measure)],
        rows: [[value === null ? "—" : widget.denominator ? Number(value.toFixed(1)) : value]] });
    } else {
      const keys = [widget.dimension, ...widget.measures];
      sections.push({
        title, columns: keys.map(fieldLabel),
        rows: rows.map(row => keys.map(key => {
          const value = row[key];
          return typeof value === "number" && Number.isFinite(value) ? value : value == null ? "" : String(value);
        })),
      });
    }
  }
  return sections;
}

function csvCell(value: Cell) {
  const text = typeof value === "string" ? safeSpreadsheetText(value) : String(value);
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function dashboardExport(config: DashboardConfig, data: Data, scope: { month: string; tower: string }, format: "csv" | "xlsx") {
  const sections = exportSections(config, data);
  const tower = data.buildings.find(building => building.id === scope.tower)?.name ?? "All towers";
  const metadata: Cell[][] = [
    ["Dashboard", config.name], ["Month", scope.month], ["Tower", tower],
    ["Currency", data.currency], ["Generated at (UTC)", data.generatedAt],
  ];
  if (format === "csv") {
    const rows: Cell[][] = [...metadata];
    for (const section of sections) rows.push([], [section.title], section.columns, ...section.rows);
    return new TextEncoder().encode("\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n"));
  }
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Sky Haven";
  workbook.created = new Date(data.generatedAt);
  const summary = workbook.addWorksheet("Dashboard");
  for (const row of metadata) summary.addRow(row.map(value => typeof value === "string" ? safeSpreadsheetText(value) : value));
  summary.columns = [{ width: 24 }, { width: 42 }];
  for (const [index, section] of sections.entries()) {
    const sheet = workbook.addWorksheet("Widget " + (index + 1), { views: [{ state: "frozen", ySplit: 2 }] });
    sheet.addRow([safeSpreadsheetText(section.title)]);
    sheet.addRow(section.columns.map(safeSpreadsheetText));
    for (const row of section.rows) sheet.addRow(row.map(value => typeof value === "string" ? safeSpreadsheetText(value) : value));
    sheet.columns.forEach(column => { column.width = 24; });
    sheet.getRow(1).font = { bold: true, size: 14 };
    sheet.getRow(2).font = { bold: true };
  }
  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
