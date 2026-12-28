import { styleExcelTable, type Table } from "./excel-table";
import { exportFont, exportBrand, exportFilename, exportLogo, exportPrimaryRed } from "./export-brand";

export type ExportFormat = "csv" | "xlsx";
type Cells = (string | number)[];
type Fields = Record<string, string | number>;
type ReportRow = Cells | { csv: Cells; fields?: Fields; sheet?: string; columns?: Cells };

export function heading(title: string, fields: Fields = {}) {
  const report = exportBrand + " - " + title;
  return { fields: { Report: report, ...fields }, csv: [report, ...Object.values(fields)] };
}

export function header(sheet: string, ...columns: Cells) {
  return { sheet, columns, csv: columns };
}

function csvFile(rows: Cells[]) {
  const csv = rows.map(row => row.map(value => {
    const safe = typeof value === "string" && /^\s*[=+@-]/.test(value) ? "'" + value : String(value);
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
  return new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
}

// Summary rows contain pairs of fields or a metric with a note.
function dashboardTables(report: ReportRow[]) {
  const summary: Table = { name: "Summary", columns: [], rows: [[]] };
  const tables = [summary];
  let detail: Table | undefined;
  function field(label: string | number, value: string | number) {
    summary.columns.push(label);
    summary.rows[0].push(value);
  }
  for (const row of report) {
    if (!Array.isArray(row)) {
      if (row.fields) Object.entries(row.fields).forEach(([key, value]) => field(key, value));
      if (row.sheet && row.columns) {
        detail = { name: row.sheet, columns: row.columns, rows: [] };
        tables.push(detail);
      }
    } else if (row.length && detail) {
      detail.rows.push(row);
    } else if (row.length === 3) {
      field(row[0], row[1]);
      if (row[2] !== "") field(row[0] + " note", row[2]);
    } else {
      for (let i = 0; i < row.length; i += 2) field(row[i], row[i + 1]);
    }
  }
  return tables;
}

export async function dashboardExcel(report: ReportRow[], logo?: string) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  book.creator = exportBrand;
  const tables = dashboardTables(report);
  book.title = String(tables[0].rows[0][0]);
  const logoId = logo ? book.addImage({ base64: logo, extension: "jpeg" }) : undefined;
  const headerRow = logoId === undefined ? 1 : 2;
  for (const table of tables) {
    const { name, columns, rows } = table;
    const sheet = book.addWorksheet(name, {
      properties: { tabColor: { argb: name === "Summary" ? "FF147D74" : "FF7397B6" } },
      views: [{ state: "frozen", ySplit: headerRow, showGridLines: false }],
      pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `1:${headerRow}` },
      headerFooter: { oddFooter: "&L" + exportBrand + "   /   &A&R&P of &N" },
    });
    if (logoId !== undefined) {
      sheet.addRow([exportBrand]).height = 42;
      sheet.mergeCells("A1:B1");
      const brand = sheet.getCell("A1");
      brand.font = { name: exportFont, size: 18, bold: true, color: { argb: exportPrimaryRed } };
      brand.alignment = { vertical: "middle", horizontal: "left", indent: 9 };
      sheet.addImage(logoId, { tl: { col: 0, row: 0 }, ext: { width: 81, height: 54 }, editAs: "absolute" });
    }
    sheet.addRow(columns);
    sheet.addRows(rows);
    if (name !== "Summary" && rows.length) {
      sheet.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: rows.length + headerRow, column: columns.length } };
    }
    styleExcelTable(sheet, table, headerRow);
  }
  return new Blob([new Uint8Array(await book.xlsx.writeBuffer())], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export async function exportDashboard(format: ExportFormat, report: ReportRow[], end: string, prefix = "dashboard") {
  const file = format === "xlsx" ? await dashboardExcel(report, await exportLogo()) : csvFile(report.map(row => Array.isArray(row) ? row : row.csv));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = exportFilename(prefix + "-" + end + "." + format);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
