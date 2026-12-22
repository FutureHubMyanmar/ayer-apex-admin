import { test } from "node:test";
import assert from "node:assert/strict";
import { financialSummary, type LedgerRow } from "../src/lib/server/management-finance";

const bill: LedgerRow = {
  day: "2026-11-01", building: "a", age: 0, category: "Water", count: 1,
  billed: 1000, remaining: 1000, cash: 0, items: null,
};

test("a partial receipt reconciles to the cent by type, tower and calendar week", () => {
  const data = financialSummary([
    { ...bill, remaining: 333, items: [
      { description: "Maintenance Fee · Nov 2026 · M1", cents: 500 },
      { description: "Water Bill · Nov 2026 · W1", cents: 500 },
    ] },
    { ...bill, building: null, day: "2026-11-02" },
    { ...bill, day: "2026-11", count: 0, billed: 0, remaining: 0, cash: 800 },
  ], "2026-11-03", new Map([["a","A"]]), new Map([["water bill", "Water"]]));
  assert.deepEqual(data.weekly.map(r => r.week), ["1 Nov", "2–3 Nov"]);
  assert.deepEqual(data.byType.map(r => [r.type, r.billed, r.collected]), [["Water",15,3.34], ["Maintenance",5,3.33]]);
  assert.deepEqual(data.monthly.at(-1), { month: "2026-11", bills: 2, billed: 20, collected: 6.67, outstanding: 13.33, cash: 8 });
  for (const group of [data.weekly, data.towers, data.byType]) {
    assert.equal(group.reduce((sum, r) => sum + Math.round(r.outstanding * 100), 0), 1333);
  }
});

test("aging includes old debts without attributing them to recent billings", () => {
  const data = financialSummary([-1, 0, 1, 30, 31, 60, 61, 90, 91, null].map(age =>
    ({ ...bill, day: "", age })), "2026-01-31", new Map(), new Map());
  assert.deepEqual(data.aging.map(r => r.bills), [2,2,2,2,1,1]);
  assert.equal(data.overdue, 70);
  assert.equal(data.outstanding, 100);
  assert.equal(data.monthly[0].month, "2025-08");
  assert.equal(data.monthly.some(m => m.billed), false);
});
