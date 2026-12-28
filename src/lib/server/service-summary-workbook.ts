import ExcelJS from "exceljs";
import { appDayjs } from "@/lib/date-time";
import { publicBranding } from "@/lib/branding";
import type { serviceSummary } from "./service-summary";

type Report = Awaited<ReturnType<typeof serviceSummary>>;
const headings = ["No.", "Tower", "Service Type", "Service Name", "Request Count", "Unit Price / Rate", "Total Bill Amount", "Remarks / Notes"];
const title = "Consolidated Service Request Monthly Summary Report";

function shade(row: ExcelJS.Row, background: string, foreground = "FF650020") {
  for (let i = 1; i <= headings.length; i++) {
    const cell = row.getCell(i);
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: background } };
    cell.font = { bold: true, color: { argb: foreground } };
  }
}

function missingNote(count: number) {
  return count ? `${count} missing cost${count === 1 ? "" : "s"} excluded` : "";
}

export async function serviceWorkbook(report: Report, brandSettings = publicBranding(null)) {
  const exportBrand = brandSettings.companyName;
  const exportPrimaryRed = "FF" + brandSettings.primaryColor.slice(1).toUpperCase();
  const book = new ExcelJS.Workbook();
  book.title = title;
  book.creator = exportBrand;
  book.created = report.generatedAt;
  const { period, currency } = report;
  const generated = appDayjs(report.generatedAt).format("DD MMM YYYY, HH:mm") + " MMT";
  for (const [month, summary] of report.months) {
    const start = appDayjs(month + "-01");
    const from = period.date_from.startsWith(month) ? period.date_from : month + "-01";
    const to = period.date_to.startsWith(month) ? period.date_to : start.endOf("month").format("YYYY-MM-DD");
    const sheet = book.addWorksheet(start.format("MMM YYYY"), {
      views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
      pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:5" },
    });
    function banner(index: number, text: string) {
      sheet.mergeCells(index, 1, index, index === 1 ? 6 : headings.length);
      const cell = sheet.getCell(index, 1);
      cell.value = text;
      cell.font = { size: index === 1 ? 16 : 11, bold: index < 3, color: { argb: index === 1 ? exportPrimaryRed : "FF364960" } };
      cell.alignment = { vertical: "middle", wrapText: true };
      sheet.getRow(index).height = index === 1 ? 34 : 22 * Math.ceil(text.length / 130);
    }
    banner(1, title);
    sheet.mergeCells("G1:H1");
    const brand = sheet.getCell("G1");
    brand.value = exportBrand;
    brand.font = { name: brandSettings.fontFamily === "Default" ? "Calibri" : brandSettings.fontFamily, size: 16, bold: true, color: { argb: exportPrimaryRed } };
    brand.alignment = { horizontal: "right", vertical: "middle" };
    banner(2, `${start.format("MMMM YYYY")}   ·   ${from} to ${to}   ·   Generated ${generated}`);
    banner(3, [report.tower, report.type, period.status, currency].join("   ·   "));
    banner(4, "Amounts use recorded request costs. Rates appear only for uniform costs. Payment status is unavailable.");
    const header = sheet.addRow(headings);
    shade(header, "FFF4EEF0", exportPrimaryRed);
    header.height = 28;
    const widths = [7, 18, 20, 23, 18, 23, 24, 30];
    const caps = [11, 34, 32, 48, 18, 32, 32, 48];
    let no = 0;

    function add(values: (string | number | null)[], color?: string) {
      const row = sheet.addRow(values);
      if (color) shade(row, color, color === exportPrimaryRed ? "FFFFFFFF" : "FF263A50");
      row.getCell(5).numFmt = "#,##0";
      for (const col of [6, 7]) row.getCell(col).numFmt = `#,##0.00 "${currency}"`;
      let lines = 1;
      values.forEach((value, i) => {
        if (value == null) return;
        const length = typeof value === "number" && (i === 5 || i === 6)
          ? value.toLocaleString("en-US", { minimumFractionDigits: 2 }).length + 5
          : String(value).replace(/[^\x00-\xff]/g, "xx").length;
        widths[i] = Math.min(caps[i], Math.max(widths[i], length + 4));
        lines = Math.max(lines, Math.ceil(length / (widths[i] - 3)));
      });
      row.height = 8 + lines * 17;
    }
    function total(label: string, value: Pick<typeof summary, "count" | "amount" | "missing">, color: string) {
      add([null, null, null, label, value.count, null, value.amount.toNumber(), missingNote(value.missing)], color);
    }
    for (const tower of summary.towers.values()) {
      for (const [name, type] of tower.types) {
        for (const service of type.services) {
          const note = [service.statuses, missingNote(service.missing), !service.rate && !service.missing ? "Variable costs" : ""]
            .filter(Boolean).join(" · ");
          add([++no, tower.name, name, service.service, service.count, service.rate?.toNumber() ?? null,
            service.missing === service.count ? null : service.amount.toNumber(), note]);
        }
        total("Subtotal · " + name, type, "FFEAF2FA");
      }
      total("Tower Total · " + tower.name, tower, "FFF3DEE5");
    }
    if (!summary.count) add([null, null, null, "No matching requests"]);
    total("Grand Total", summary, exportPrimaryRed);
    widths.forEach((width, i) => { sheet.getColumn(i + 1).width = width; });
    sheet.eachRow((row, index) => {
      if (index < 5) return;
      for (let i = 1; i <= headings.length; i++) {
        const cell = row.getCell(i);
        const numeric = i >= 5 && i <= 7;
        cell.alignment = { vertical: "middle", horizontal: numeric ? "right" : i === 1 ? "center" : "left", wrapText: !numeric };
        cell.border = { bottom: { style: "thin", color: { argb: "FFE4E9EF" } } };
      }
    });
  }
  return book.xlsx.writeBuffer();
}
