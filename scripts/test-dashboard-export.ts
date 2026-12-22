import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ExcelJS from "exceljs";
import { dashboardExcel, header, heading } from "../src/lib/client/dashboard-export";

test("Excel overview keeps summary fields and different datasets in their own columns", async () => {
  const blob = await dashboardExcel([
    heading("Billing", { Currency: "MMK" }),
    ["Start", "2026-12-01", "End", "2026-12-31"],
    ["Collected", 0, "Paid invoices"],
    [], header("Monthly billing", "Month", "Billed"),
    ["2026-12", 25000],
    ["2027-01", 10000],
    ["Total", 35000],
    [], header("Payments", "Unit", "Resident", "Amount"),
    ["A-101", "မောင်မောင်", 15000],
    [], header("Empty", "Code", "Status"),
  ]);
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await blob.arrayBuffer());
  assert.deepEqual(book.worksheets.map(sheet => sheet.name), ["Summary", "Monthly billing", "Payments", "Empty"]);
  const [summary, monthly, payments, empty] = book.worksheets;
  assert.deepEqual(summary.getSheetValues().slice(1).map(row => (row as unknown[]).slice(1)), [
    ["Report", "Currency", "Start", "End", "Collected", "Collected note"],
    ["Ayer Apex - Billing", "MMK", "2026-12-01", "2026-12-31", 0, "Paid invoices"],
  ]);
  assert.equal(monthly.getCell("B2").value, 25000);
  assert.equal(monthly.getCell("B2").numFmt, "#,##0");
  assert.notDeepEqual(monthly.getCell("A2").fill, monthly.getCell("A3").fill);
  assert.equal(monthly.getCell("B4").font.bold, true);
  assert.equal(monthly.getCell("B4").value, 35000);
  assert.equal(payments.getCell("B2").value, "မောင်မောင်");
  assert.equal(payments.getCell("C2").value, 15000);
  assert.equal(payments.autoFilter, "A1:C2");
  assert.equal(empty.rowCount, 1);
  for (const sheet of book.worksheets) {
    const fill = sheet.getCell("A1").fill;
    assert.ok(fill.type === "pattern" && fill.fgColor?.argb === "FFB0163F");
    assert.equal(sheet.getCell("A1").font.color?.argb, "FFFFFFFF");
    assert.equal(sheet.views[0].state, "frozen");
  }
});

test("Excel overview embeds the logo above the filterable header on each sheet", async () => {
  const logo = await readFile(new URL("../public/ayar-apex-emblem.jpg", import.meta.url));
  const blob = await dashboardExcel([
    heading("Executive Dashboard"),
    header("Tower indicators", "Indicator", "Tower A", "Tower B"),
    ["Units", 20, 30],
  ], `data:image/jpeg;base64,${logo.toString("base64")}`);
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await blob.arrayBuffer());
  for (const sheet of book.worksheets) {
    assert.equal(sheet.getImages().length, 1);
    assert.equal(sheet.getImages()[0].range.tl.nativeRow, 0);
    assert.equal(sheet.getCell("A1").value, "Ayer Apex");
    assert.equal(sheet.getCell("A1").font.color?.argb, "FFB0163F");
    const view = sheet.views[0];
    assert.ok(view.state === "frozen");
    assert.equal(view.ySplit, 2);
    assert.equal(sheet.pageSetup.printTitlesRow, "1:2");
    const fill = sheet.getCell("A2").fill;
    assert.ok(fill.type === "pattern" && fill.fgColor?.argb === "FFB0163F");
    assert.equal(sheet.getCell("A2").font.color?.argb, "FFFFFFFF");
  }
  const tower = book.getWorksheet("Tower indicators")!;
  assert.equal(tower.autoFilter, "A2:C3");
  assert.equal(tower.getCell("A2").value, "Indicator");
  assert.equal(tower.getCell("C3").value, 30);
});
