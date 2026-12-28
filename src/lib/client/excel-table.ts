import type { Worksheet } from "exceljs";
import { exportFont, exportPrimaryRed } from "./export-brand";

type Cells = (string | number)[];
export type Table = { name: string; columns: Cells; rows: Cells[] };

export function styleExcelTable(sheet: Worksheet, { name, columns, rows }: Table, headerRow: number) {
  const summary = name === "Summary";
  const widths = columns.map((label, index) => {
    const min = summary ? 19 : 15;
    const widest = rows.reduce((width, row) => Math.max(width, String(row[index] ?? "").length + 4), min);
    return Math.max(min, Math.min(name === "Notes" ? 95 : 48, Math.max(widest, String(label).length + (summary ? 4 : 7))));
  });
  widths.forEach((width, i) => { sheet.getColumn(i + 1).width = width; });
  sheet.eachRow((row, number) => {
    if (number < headerRow) return;
    const isHeader = number === headerRow;
    const total = !isHeader && row.getCell(1).value === "Total";
    const fill = isHeader ? exportPrimaryRed : total ? "FFE1F2EF" : (number - headerRow) % 2 ? "FFFFFFFF" : "FFF4F7FA";
    let lines = 1;
    for (let i = 0; i < columns.length; i++) {
      const cell = row.getCell(i + 1);
      const numeric = typeof cell.value === "number";
      const text = String(cell.value ?? "");
      const wide = /[\u1000-\u109F]/.test(text);
      lines = Math.max(lines, Math.ceil(text.length * (wide ? 1.6 : 1.12) / (widths[i] - (isHeader && !summary ? 5 : 2))));
      cell.font = {
        name: wide ? "Myanmar Text" : exportFont, size: summary && numeric ? 13 : 11,
        bold: isHeader || total || (summary && numeric),
        color: { argb: isHeader ? "FFFFFFFF" : total || (summary && numeric) ? "FF10675F" : "FF263B50" },
      };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
      cell.border = { bottom: { style: "thin", color: { argb: isHeader ? exportPrimaryRed : "FFE1E8EF" } } };
      cell.alignment = { vertical: "middle", horizontal: numeric ? "right" : "left", indent: 1, wrapText: !numeric };
      if (numeric && !/^(year|floor|hour|code|unit)$/i.test(String(columns[i]))) {
        cell.numFmt = Number.isInteger(cell.value) ? "#,##0" : "#,##0.00########";
      }
    }
    row.height = Math.min(408, Math.max(isHeader ? 32 : summary ? 38 : total ? 27 : 23, lines * 17 + 7));
  });
}
