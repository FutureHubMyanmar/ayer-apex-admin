import assert from "node:assert/strict";
import test from "node:test";
import { parseHiddenColumns, SERIAL_COLUMN_KEY, toggleHiddenColumn } from "../src/lib/admin-ui/table-column-visibility";
import { hostUnitDetailHref, migrateVisitorRegistrationColumns, migrateVisitorValidityColumns } from "../src/lib/admin-ui/visitor-registration-columns";

const keys = ["code", "visitor", "status", "actions"];

test("stored preferences are sanitized and keep at least one data column visible", () => {
  assert.deepEqual(parseHiddenColumns(null, keys, true), []);
  assert.deepEqual(parseHiddenColumns("not json", keys, true), []);
  assert.deepEqual(parseHiddenColumns(JSON.stringify(["visitor", "visitor", "obsolete", 2, SERIAL_COLUMN_KEY]), keys, true), ["visitor", SERIAL_COLUMN_KEY]);
  assert.deepEqual(parseHiddenColumns(JSON.stringify([...keys, SERIAL_COLUMN_KEY]), keys, true), ["visitor", "status", "actions", SERIAL_COLUMN_KEY]);
  assert.deepEqual(parseHiddenColumns(JSON.stringify([SERIAL_COLUMN_KEY]), keys, false), []);
  assert.deepEqual(parseHiddenColumns(JSON.stringify(["visitor"]), [...keys, "new-column"], true), ["visitor"]);
});

test("columns and serial numbers can be toggled without hiding every data column", () => {
  let hidden = toggleHiddenColumn([], "visitor", keys, true);
  hidden = toggleHiddenColumn(hidden, "status", keys, true);
  hidden = toggleHiddenColumn(hidden, "actions", keys, true);
  assert.deepEqual(toggleHiddenColumn(hidden, "code", keys, true), hidden);
  hidden = toggleHiddenColumn(hidden, SERIAL_COLUMN_KEY, keys, true);
  assert.ok(hidden.includes(SERIAL_COLUMN_KEY));
  hidden = toggleHiddenColumn(hidden, "visitor", keys, true);
  assert.ok(!hidden.includes("visitor"));
  assert.deepEqual(toggleHiddenColumn(hidden, "unknown", keys, true), hidden);
});

test("combined visitor/host preferences migrate while other saved choices remain intact", () => {
  assert.deepEqual(JSON.parse(migrateVisitorRegistrationColumns(JSON.stringify(["visitor", "actions", SERIAL_COLUMN_KEY]))), ["visitor", "actions", SERIAL_COLUMN_KEY, "host"]);
  assert.deepEqual(JSON.parse(migrateVisitorRegistrationColumns(JSON.stringify(["status"]))), ["status"]);
  assert.deepEqual(JSON.parse(migrateVisitorRegistrationColumns("not json")), []);
});

test("host unit links require real data and encode the unit identifier", () => {
  assert.equal(hostUnitDetailHref("A-101", "unit/42"), "/dashboard/units/unit%2F42");
  assert.equal(hostUnitDetailHref("A-101", null), undefined);
  assert.equal(hostUnitDetailHref("-", "unit-1"), undefined);
  assert.equal(hostUnitDetailHref(null, "unit-1"), undefined);
});

test("old validity settings migrate to both date columns without losing other preferences", () => {
  assert.deepEqual(JSON.parse(migrateVisitorValidityColumns(JSON.stringify(["validity", "visitor", "status"]))), ["visitor", "status", "validFrom", "validTo"]);
  assert.deepEqual(JSON.parse(migrateVisitorValidityColumns(JSON.stringify(["host", "status"]))), ["host", "status"]);
  const v1 = JSON.stringify(["visitor", "validity", SERIAL_COLUMN_KEY]);
  const migrated = JSON.parse(migrateVisitorValidityColumns(migrateVisitorRegistrationColumns(v1)));
  assert.deepEqual(migrated, ["visitor", SERIAL_COLUMN_KEY, "host", "validFrom", "validTo"]);
});
