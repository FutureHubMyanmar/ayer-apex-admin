import { test } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import ExcelJS from "exceljs";
import { groupServices, summaryPeriod, summaryQuery, type ServiceGroup } from "../src/lib/server/service-summary";
import { serviceWorkbook } from "../src/lib/server/service-summary-workbook";
import { prisma } from "../src/lib/prisma";

test("Myanmar date boundaries, leap month, non-adjacent sheets and validation", () => {
  const february = summaryPeriod({ month: "2", year: "2024" });
  assert.equal(february.date_to, "2024-02-29");
  assert.equal(february.status, "Completed / Billed");
  assert.deepEqual(summaryQuery(february).values.slice(0, 2),
    [new Date("2024-01-31T17:30Z"), new Date("2024-02-29T17:30Z")]);
  const range = { date_from: "2025-12-10", date_to: "2026-02-12" };
  assert.deepEqual(summaryPeriod({ ...range, months: "2026-02,2025-12" }).months, ["2025-12", "2026-02"]);
  assert.throws(() => summaryPeriod({ ...range, months: "2025-10" }));
  assert.throws(() => summaryPeriod({ ...range, status: "invalid" }));
  assert.throws(() => summaryPeriod({ ...range, date_to: "2025-10-10" }));
  assert.throws(() => summaryPeriod({ ...range, date_to: "2031-01-01" }));
});

test("Excel round trip preserves monthly grouping, numeric totals, formatting and empty months", async () => {
  const period = summaryPeriod({ date_from: "2026-01-12", date_to: "2026-02-28" });
  const base: ServiceGroup = {
    month: "2026-01", towerId: "a", tower: "Tower A", type: "Maintenance", service: "Electrical",
    count: 2, amount: new Prisma.Decimal("0.2"), rate: new Prisma.Decimal("0.1"), missing: 0, statuses: "Completed",
  };
  const months = groupServices(period.months, [
    base,
    { ...base, service: "Plumbing", amount: new Prisma.Decimal("0.1"), rate: null },
    { ...base, type: "Service", service: "Security", amount: new Prisma.Decimal(0), rate: null, missing: 2 },
    { ...base, towerId: "b", tower: "Tower B" },
  ]);
  const bytes = await serviceWorkbook({ period, tower: "All towers", type: "All service types", currency: "MMK", months, generatedAt: new Date() });
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes);
  assert.deepEqual(book.worksheets.map(s => s.name), ["Jan 2026", "Feb 2026"]);
  const [jan, feb] = book.worksheets;
  assert.ok("ySplit" in jan.views[0] && jan.views[0].ySplit === 5);
  assert.match(jan.getCell("A2").text, /2026-01-12 to 2026-01-31/);
  assert.deepEqual(Array.from(jan.getRow(5).values as string[]).slice(1), [
    "No.", "Tower", "Service Type", "Service Name", "Request Count", "Unit Price / Rate", "Total Bill Amount", "Remarks / Notes",
  ]);
  assert.equal(jan.getCell("F6").value, 0.1);
  assert.equal(jan.getCell("F7").value, null);
  assert.match(jan.getCell("H7").text, /Variable/);
  assert.match(jan.getCell("H9").text, /missing/);
  for (const [row, label, count, amount] of [[8, "Subtotal · Maintenance", 4, 0.3], [11, "Tower Total · Tower A", 6, 0.3], [15, "Grand Total", 8, 0.5]]) {
    assert.equal(jan.getCell("D" + row).text, label);
    assert.equal(jan.getCell("E" + row).value, count);
    assert.equal(jan.getCell("G" + row).value, amount);
    assert.equal(jan.getCell("G" + row).font.bold, true);
    assert.match(jan.getCell("G" + row).numFmt, /MMK/);
  }
  assert.equal(new Set([5, 8, 11, 15].map(i => JSON.stringify(jan.getCell("D" + i).fill))).size, 4);
  assert.equal(feb.getCell("D6").text, "No matching requests");
  assert.equal(feb.getCell("E7").value, 0);
  assert.equal(feb.getCell("G7").value, 0);
});

// Shadow the tables with read-only fixtures to exercise the actual PostgreSQL query.
test("SQL isolates request month, tower, type, cost and status without counting VIP visits", { skip: !process.env.DATABASE_URL }, async () => {
  const query = (filters: Record<string, string>) => prisma.$queryRaw<ServiceGroup[]>(Prisma.sql`
    WITH "Building"(id,name) AS (VALUES ('a','Tower A'),('b','Tower B')),
    "Unit"(id,"buildingId") AS (VALUES ('1','a'),('2','b')),
    "RequestType"(id,name,category) AS (VALUES ('pl','Plumbing','Maintenance'), ('cl','Cleaning','Service')),
    "MaintenanceRequest"(date,"unitId",category,description,cost,status) AS (VALUES
      (timestamp '2026-01-31 17:29:59','1','Plumbing','',1.20,'Completed'),
      (timestamp '2026-01-31 17:30:00','1','Plumbing','',0.10,'Completed'),
      (timestamp '2026-02-01','1','Plumbing','',0.20,'Billed'),
      (timestamp '2026-02-01','1','VIP-Visitor','',90,'Completed'),
      (timestamp '2026-02-01','2','Cleaning','[Deep clean] private note',15,'Completed'),
      (timestamp '2026-02-01',NULL,'','',NULL,'Pending'),
      (timestamp '2026-02-28 17:30:00','1','Plumbing','',5,'Completed'))
    ${summaryQuery(summaryPeriod({ month: "2026-02", ...filters }))}`);
  const rows = await query({});
  assert.equal(rows.length, 2);
  assert.equal(rows[0].count, 2);
  assert.equal(rows[0].amount.toString(), "0.3");
  assert.equal(rows[0].rate, null);
  assert.equal(rows[1].service, "Deep clean");
  assert.equal(rows[1].rate?.toNumber(), 15);
  assert.equal((await query({ service_type_id: "group:Service" })).length, 1);
  assert.equal((await query({ service_type_id: "pl", tower_id: "b" })).length, 0);
  const [unknown] = await query({ status: "Pending" });
  assert.equal(unknown.tower, "Unassigned");
  assert.equal(unknown.service, "Unspecified");
  assert.equal(unknown.missing, 1);
});
