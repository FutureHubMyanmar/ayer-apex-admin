import assert from "node:assert/strict";
import test from "node:test";
import { filterDeliveryLogs, sortDeliveryLogs, type DeliveryLogFilters } from "../src/lib/admin-ui/delivery-logs";

const rows = [
  { id: "a", code: "DL-10", company: "Fast Box", unit: "A-10", item: "Parcel", status: "Arrived", driverName: "Aung", _raw: { arrival: "2026-12-12T17:30:00+06:30" } },
  { id: "b", code: "DL-2", company: "Food Now", unit: "A-2", item: "Food", status: "Delivered", recipientName: "Hla", _raw: { arrival: "2026-12-12T09:15:00+06:30" } },
  { id: "c", code: "DL-3", company: "Fast Box", unit: "A-2", item: "Parcel", status: "Returned", _raw: { arrival: null } },
];
const noFilters: DeliveryLogFilters = { search: "", unit: null, item: null, status: null };

test("delivery filters combine search, unit, item, and status", () => {
  assert.deepEqual(filterDeliveryLogs(rows, { ...noFilters, search: "  FAST " }).map((row) => row.id), ["a", "c"]);
  assert.deepEqual(filterDeliveryLogs(rows, { ...noFilters, search: "hla", unit: "A-2", status: "Delivered" }).map((row) => row.id), ["b"]);
  assert.deepEqual(filterDeliveryLogs(rows, { ...noFilters, item: "Parcel", unit: "A-2" }).map((row) => row.id), ["c"]);
  assert.deepEqual(filterDeliveryLogs([{ id: "padded", unit: " A-2 ", item: " Parcel " }], { ...noFilters, unit: "A-2", item: "Parcel" }).map((row) => row.id), ["padded"]);
  assert.deepEqual(filterDeliveryLogs(rows, { ...noFilters, search: "no match" }), []);
  assert.equal(filterDeliveryLogs([{ id: "empty" }], noFilters).length, 1);
});

test("delivery sorting uses the selected field and chronological arrival instants", () => {
  assert.deepEqual(sortDeliveryLogs(rows, { key: "code", direction: "asc" }).map((row) => row.id), ["b", "c", "a"]);
  assert.deepEqual(sortDeliveryLogs(rows, { key: "item", direction: "asc" }).map((row) => row.id), ["b", "a", "c"]);
  assert.deepEqual(sortDeliveryLogs(rows, { key: "unit", direction: "asc" }).map((row) => row.id), ["b", "c", "a"]);
  assert.deepEqual(sortDeliveryLogs(rows, { key: "arrival", direction: "asc" }).map((row) => row.id), ["b", "a", "c"]);
  assert.deepEqual(sortDeliveryLogs(rows, { key: "arrival", direction: "desc" }).map((row) => row.id), ["a", "b", "c"]);
  assert.deepEqual(rows.map((row) => row.id), ["a", "b", "c"]);
});
