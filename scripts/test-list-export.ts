import assert from "node:assert/strict";
import test from "node:test";
import { Workbook } from "exceljs";
import { listData, workbook } from "../src/lib/client/list-export";
import { exportFilename, exportSummary } from "../src/lib/client/export-brand";

test("list exports use Ayar Apex and Myanmar time", () => {
  assert.equal(exportFilename("Gym / Pool.pdf"), "Ayar Apex - Gym - Pool.pdf");
  assert.equal(exportSummary(1, new Date("2026-12-16T18:00:00Z")), "1 record   |   17 Dec 2026, 12:30 AM MMT");
});

test("export keeps filtered order and skips hidden cells, actions and private fields", async () => {
  const rows = Array.from({ length: 47 }, (_, i) => ({
    code: "R" + i, name: "မင်္ဂလာပါ", active: i % 2 === 0, _raw: { private: true }, email: "hidden@example.org",
  })).filter(row => row.active).reverse();
  const data = await listData("Roles", { rows, columns: ["code", ["name", "active"], "email", null] }, [3]);
  assert.deepEqual(data.headers, ["ID", "Name", "Active"]);
  assert.equal(data.rows.length, 24);
  assert.deepEqual(data.rows[0], ["R46", "မင်္ဂလာပါ", "Yes"]);
  assert.deepEqual(data.rows.at(-1), ["R0", "မင်္ဂလာပါ", "Yes"]);
});

test("selection intersects filtered rows in display order and respects hidden columns", async () => {
  const source = {
    rows: async () => [{ id: 3, name: "C" }, { id: 2, name: "B" }, { id: 1, name: "A" }],
    columns: ["id", "name"],
  };
  const selected = await listData("Visitors", source, [1], new Set(["1", "3", "4"]));
  assert.deepEqual(selected.rows, [["C"], ["A"]]);
  assert.deepEqual((await listData("Visitors", source, [], new Set(["4"]))).rows, []);
  assert.equal((await listData("Visitors", source, [], new Set())).rows.length, 3);
});

test("mixed visitor and delivery rows can share an id", async () => {
  const data = await listData("Log", {
    rows: [{ kind: "visitor", id: 1 }, { kind: "delivery", id: 1 }],
    columns: ["kind"],
    rowId: row => Object.values(row).join("-"),
  }, [], new Set(["delivery-1"]));
  assert.deepEqual(data.rows, [["delivery"]]);
});

test("Excel retains numbers, Unicode and literal text and applies a filter to every row", async () => {
  const data = await listData("Payments", {
    rows: async () => [{ code: "001", name: "မောင်မောင်", amount: 1200 }, { code: "002", name: "=1+1", amount: 0 }],
    columns: ["code", "name", "amount"],
  });
  const book = new Workbook();
  await book.xlsx.load(await workbook(data));
  const sheet = book.worksheets[0];
  assert.equal(book.creator, "Ayar Apex");
  assert.equal(sheet.getCell("A1").value, "Ayar Apex");
  assert.equal(sheet.getCell("A2").value, "Payments");
  assert.match(String(sheet.getCell("A3").value), /^2 records.*MMT$/);
  assert.equal(sheet.getCell("A5").value, "001");
  assert.equal(sheet.getCell("B5").value, "မောင်မောင်");
  assert.equal(sheet.getCell("B6").value, "=1+1");
  assert.equal(sheet.getCell("C6").value, 0);
  assert.equal(sheet.autoFilter, "A4:C6");
});
