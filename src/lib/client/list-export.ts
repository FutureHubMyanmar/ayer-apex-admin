import { exportFont, exportBrand, exportLogo, exportPrimaryRed, exportSummary } from "./export-brand";

export type ListSource = {
  serviceSummary?: { from?: string; to?: string; tower?: string; months?: string[] };
  rows: readonly object[] | (() => Promise<readonly object[]>);
  rowId?: (row: object) => string;
  // Each entry corresponds to a displayed column. Split composite cells into separate export fields.
  columns: (string | string[] | null)[];
};

type Value = string | number;
export type ListData = { title: string; headers: string[]; rows: Value[][] };

const labels: Record<string, string> = {
  code: "ID", invoiceId: "Invoice ID", requestId: "Request ID", dept: "Department",
  ipAddress: "IP address", energy: "Energy (kWh)", fromApp: "Mobile payment", passNo: "Pass No.",
  requestDateTime: "Requested at", vehicleNo: "Vehicle No.", chargerNo: "Charger No.", chargingNo: "Charging No.",
};

function label(key: string) {
  return labels[key] ?? key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase());
}

function value(cell: unknown): Value {
  if (typeof cell === "boolean") return cell ? "Yes" : "No";
  if (typeof cell === "number" && Number.isFinite(cell)) return cell;
  if (typeof cell === "string") return cell.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  return "";
}

export async function listData(title: string, source: ListSource, hidden: number[] = [], selected?: ReadonlySet<string>): Promise<ListData> {
  const fields = source.columns.flatMap((column, i) => hidden.includes(i + 1) || !column ? [] : column);
  const rows = typeof source.rows === "function" ? await source.rows() : source.rows;
  const records = selected?.size
    ? rows.filter(row => selected.has(source.rowId?.(row) ?? String((row as { id?: unknown }).id)))
    : rows;
  return {
    title,
    headers: fields.map(label),
    rows: records.map(row => fields.map(key => value((row as Record<string, unknown>)[key]))),
  };
}

export async function workbook(data: ListData) {
  const [{ default: ExcelJS }, logo] = await Promise.all([import("exceljs"), exportLogo()]);
  const book = new ExcelJS.Workbook();
  book.creator = exportBrand;
  book.title = exportBrand + " - " + data.title;
  const sheet = book.addWorksheet("Records", {
    views: [{ state: "frozen", ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:4" },
  });
  const summary = exportSummary(data.rows.length);
  sheet.addRow([exportBrand]);
  sheet.addRow([data.title]);
  sheet.addRow([summary]);
  sheet.addRow(data.headers);
  sheet.addRows(data.rows);
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: data.rows.length + 4, column: data.headers.length } };
  data.headers.forEach((header, i) => {
    const width = data.rows.reduce((max, row) => Math.max(max, String(row[i]).length), header.length + 3);
    const col = sheet.getColumn(i + 1);
    col.width = Math.max(14, Math.ceil(52 / data.headers.length), Math.min(55, width + 3));
    col.alignment = { vertical: "middle", wrapText: true };
  });
  for (const index of [1, 2, 3]) {
    if (data.headers.length > 1) sheet.mergeCells(index, 1, index, data.headers.length);
    const cell = sheet.getCell(index, 1);
    sheet.getRow(index).height = [42, 27, 22][index - 1];
    cell.font = { name: exportFont, bold: index !== 3, size: [18, 14, 10][index - 1],
      color: { argb: [exportPrimaryRed, "FF301924", "FF665361"][index - 1] } };
    cell.alignment = { vertical: "middle", horizontal: "left", indent: index === 1 && logo ? 9 : 1 };
  }
  if (logo) {
    const imageId = book.addImage({ base64: logo, extension: "jpeg" });
    sheet.addImage(imageId, { tl: { col: 0, row: 0 }, ext: { width: 81, height: 54 }, editAs: "absolute" });
  }
  const header = sheet.getRow(4);
  header.height = 24;
  header.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: exportPrimaryRed } };
  for (let index = 6; index <= sheet.rowCount; index += 2) {
    sheet.getRow(index).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFAF6F8" } };
  }
  return book.xlsx.writeBuffer();
}
