import { exportBrand, exportFilename } from "./export-brand";

export type ExportFormat = "csv" | "xlsx";
type Cells = (string | number)[];
type ReportRow = Cells | { header: Cells };

export function header(...cells: Cells) {
  return { header: cells };
}

function csvFile(rows: Cells[]) {
  const csv = rows.map(row => row.map(value => {
    const safe = typeof value === "string" && /^\s*[=+@-]/.test(value) ? "'" + value : String(value);
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
  return new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
}

async function excelFile(rows: Cells[], headers: Set<number>) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  book.creator = exportBrand;
  book.title = String(rows[0][0]);
  const sheet = book.addWorksheet("Dashboard", {
    views: [{ state: "frozen", ySplit: 1, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  sheet.addRows(rows);
  sheet.columns.forEach((column, i) => {
    column.width = rows.reduce((width, row) => Math.max(width, Math.min(48, String(row[i] ?? "").length + 4)), 16);
    column.alignment = { vertical: "middle", wrapText: true };
  });
  for (const index of headers) {
    const row = sheet.getRow(index + 1);
    row.height = index === 0 ? 30 : 24;
    for (let col = 1; col <= sheet.columnCount; col++) {
      const cell = row.getCell(col);
      cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: index === 0 ? 13 : 11 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFB0163F" } };
    }
  }
  return new Blob([new Uint8Array(await book.xlsx.writeBuffer())], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export async function exportDashboard(format: ExportFormat, report: ReportRow[], end: string, prefix = "dashboard") {
  const headers = new Set<number>([0]);
  const rows = report.map((row, index) => {
    if (Array.isArray(row)) return row;
    headers.add(index);
    return row.header;
  });
  rows[0] = [exportBrand + " - " + rows[0][0], ...rows[0].slice(1)];
  const file = format === "xlsx" ? await excelFile(rows, headers) : csvFile(rows);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = exportFilename(prefix + "-" + end + "." + format);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
