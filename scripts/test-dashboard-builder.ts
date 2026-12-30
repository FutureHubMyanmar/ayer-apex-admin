import { test } from "node:test";
import assert from "node:assert/strict";
import { dashboardConfigSchema } from "../src/lib/dashboard-builder/schemas";
import { changeTemplate, emptyDashboard, placeComponent, slotIndex, templateIds, templates } from "../src/lib/dashboard-builder/templates";
import { reorderWidgets } from "../src/lib/dashboard-builder/layout";
import { recordChange, undoChange, redoChange } from "../src/lib/dashboard-builder/history";
import { calculateKpi, compatibleKpiDenominators, fieldLabel, formatDashboardValue, sortDashboardRows } from "../src/lib/dashboard-builder/display";
import { applySummaryFilters, validSummaryFilters } from "../src/lib/dashboard-builder/filters";

const widget = {
  id: "cash",
  type: "bar",
  title: "Cash receipts",
  sourceKey: "management.monthly",
  dimension: "month",
  measures: ["cash"],
  useGlobalFilters: true,
  appearance: { color: "#148777", showLegend: true, showDataLabels: false, format: "currency" },
  layout: { x: 0, y: 0, w: 6, h: 4 },
};
const config = {
  schemaVersion: 1,
  name: "Executive",
  description: "",
  settings: { columns: 12, refreshSeconds: 0, defaultPeriod: "current-month", defaultTowerId: null, showFilters: true },
  widgets: [widget],
};

test("dashboard configuration round-trips", () => {
  assert.deepEqual(dashboardConfigSchema.parse(JSON.parse(JSON.stringify(config))), config);
});

test("invalid versions, sources and chart definitions are rejected", () => {
  for (const candidate of [
    { ...config, schemaVersion: 2 },
    { ...config, widgets: [{ ...widget, sourceKey: "unapproved" }] },
    { ...config, widgets: [{ ...widget, dimension: "" }] },
    { ...config, widgets: [{ ...widget, measures: [] }] },
    { ...config, widgets: [{ ...widget, sql: "SELECT * FROM User" }] },
    { ...config, widgets: [{ ...widget, filters: [{ field: "cash", operator: "contains", value: "1" }] }] },
    { ...config, widgets: [{ ...widget, filters: [{ field: "unknown", operator: "eq", value: 1 }] }] },
    { ...config, widgets: [{ ...widget, filters: Array.from({ length: 9 }, () => ({ field: "cash", operator: "gt", value: 1 })) }] },
  ]) assert.equal(dashboardConfigSchema.safeParse(candidate).success, false);
});

test("layout bounds, widget limits and unique IDs are enforced", () => {
  for (const candidate of [
    { ...config, widgets: [{ ...widget, layout: { ...widget.layout, x: -1 } }] },
    { ...config, widgets: [{ ...widget, layout: { ...widget.layout, x: 10, w: 3 } }] },
    { ...config, widgets: [widget, widget] },
    { ...config, widgets: Array.from({ length: 31 }, (_, i) => ({ ...widget, id: String(i) })) },
  ]) assert.equal(dashboardConfigSchema.safeParse(candidate).success, false);
});

test("reordering preserves widget identity and leaves the original layout unchanged", () => {
  const original = ["a", "b", "c", "d"];
  assert.deepEqual(reorderWidgets(original, 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(reorderWidgets(original, 3, 1), ["a", "d", "b", "c"]);
  assert.deepEqual(reorderWidgets(original, -1, 2), original);
  assert.deepEqual(original, ["a", "b", "c", "d"]);
});

test("undo and redo restore snapshots, new edits clear redo and history stays bounded", () => {
  let history = { past: [] as number[], future: [] as number[] };
  for (let i = 0; i < 55; i++) history = recordChange(history, i);
  assert.equal(history.past.length, 50);
  const undone = undoChange(history, 55)!;
  assert.equal(undone.value, 54);
  const redone = redoChange(undone.history, undone.value)!;
  assert.equal(redone.value, 55);
  assert.equal(recordChange(undone.history, undone.value).future.length, 0);
  assert.equal(undoChange({ past: [], future: [] }, 1), null);
});

test("dashboard values retain financial units and count fields remain counts", () => {
  assert.equal(formatDashboardValue(1234.5, "cash", "MMK"), "1,234.5 MMK");
  assert.equal(formatDashboardValue(12, "checkIns", "MMK"), "12");
  assert.equal(formatDashboardValue(null, "cash", "MMK"), "—");
  assert.equal(fieldLabel("collected"), "Collected on bills");
});

test("table sorting uses numerical order without changing the source", () => {
  const rows = [{ amount: 2 }, { amount: 10 }, { amount: 1 }];
  assert.deepEqual(sortDashboardRows(rows, "amount", "desc").map(row => row.amount), [10, 2, 1]);
  assert.deepEqual(rows.map(row => row.amount), [2, 10, 1]);
});

test("KPI aggregation uses all towers and does not turn a zero denominator into a value", () => {
  const towers = [{ occupied: 40, units: 50 }, { occupied: 40, units: 50 }];
  assert.equal(calculateKpi(towers, "occupied", "sum", "units"), 80);
  assert.equal(calculateKpi([{ occupied: 0, units: 0 }], "occupied", "sum", "units"), null);
  assert.equal(calculateKpi([{ cash: 10 }, { cash: 25 }], "cash", "last"), 25);
  assert.equal(calculateKpi([{ outstanding: 5 }, { outstanding: 7 }], "outstanding", "sum"), 12);
  assert.equal(calculateKpi([{ occupied: 5 }, {}], "occupied", "sum"), null);
  assert.equal(calculateKpi([{ billed: 100, bills: 5 }], "billed", "sum", "bills"), null);
  assert.deepEqual(compatibleKpiDenominators("billed", ["billed", "cash", "bills"]), ["billed", "cash"]);
});

test("summary filter comparisons are typed, combined with AND and case-insensitive for text", () => {
  const rows = [
    { tower: "Tower A", units: 10 },
    { tower: "Tower B", units: 20 },
    { tower: "Annex", units: 30 },
  ];
  const filters = [
    { field: "tower", operator: "contains" as const, value: "TOWER" },
    { field: "units", operator: "gt" as const, value: 10 },
  ];
  assert.equal(validSummaryFilters("management.occupancy", filters), true);
  assert.deepEqual(applySummaryFilters(rows, filters), [rows[1]]);
  assert.equal(validSummaryFilters("management.occupancy", [{ field: "units", operator: "contains", value: "10" }]), false);
  assert.equal(validSummaryFilters("management.occupancy", [{ field: "tower", operator: "gte", value: "A" }]), false);
  assert.deepEqual(applySummaryFilters(rows, [{ field: "units", operator: "lte", value: 10 }]), [rows[0]]);
  assert.deepEqual(applySummaryFilters(rows, [{ field: "tower", operator: "neq", value: "tower a" }]), [rows[1], rows[2]]);
});

test("each dashboard template fills two 12-column rows without overlapping sections", () => {
  for (const id of templateIds) {
    const cells = new Set<string>();
    const { slots } = templates[id];
    for (const [index, slot] of slots.entries()) {
      assert.equal(slotIndex(id, slot), index);
      for (let y = slot.y; y < slot.y + slot.h; y++) {
        for (let x = slot.x; x < slot.x + slot.w; x++) {
          assert.ok(x >= 0 && x < 12 && y >= 0 && y < 2);
          assert.ok(!cells.has(x + "," + y), id);
          cells.add(x + "," + y);
        }
      }
    }
    assert.equal(cells.size, 24);
    let draft = emptyDashboard(id);
    assert.equal(dashboardConfigSchema.safeParse(draft).success, false);
    draft.name = "Personal";
    const chart = dashboardConfigSchema.parse(config).widgets[0];
    for (let i = slots.length - 1; i >= 0; i--) draft = placeComponent(draft, i, { ...chart, id: "component-" + i });
    const saved = dashboardConfigSchema.parse(JSON.parse(JSON.stringify(draft)));
    assert.equal(saved.settings.template, id);
    assert.deepEqual(saved.widgets.map(item => item.layout), slots);
    if (slots.length > 4) assert.equal(changeTemplate(saved, "two"), saved);
  }
});

test("component positions survive gaps, edits, swaps, removal and layout changes", () => {
  const draft = { ...emptyDashboard("focus"), name: "Operations" };
  const chart = dashboardConfigSchema.parse(config).widgets[0];
  const right = placeComponent(draft, 4, chart);
  assert.deepEqual(right.widgets[0].layout, templates.focus.slots[4]);
  const pair = placeComponent(right, 0, { ...chart, id: "second" });
  const swapped = placeComponent(pair, 0, chart);
  assert.deepEqual(swapped.widgets.map(item => item.id), ["cash", "second"]);
  assert.deepEqual(swapped.widgets[0].layout, { x: 0, y: 0, w: 6, h: 2 });
  const moved = placeComponent(swapped, 2, swapped.widgets[0]);
  assert.deepEqual(moved.widgets.map(item => item.layout), [templates.focus.slots[2], templates.focus.slots[4]]);
  const removed = placeComponent(moved, 2, null);
  assert.deepEqual(removed.widgets[0].layout, templates.focus.slots[4]);
  assert.deepEqual(dashboardConfigSchema.parse(removed), removed);
  assert.deepEqual(changeTemplate(removed, "two").widgets[0].layout, templates.two.slots[0]);
  assert.equal(placeComponent(pair, -1, null), pair);
  assert.equal(draft.widgets.length, 0);
});

test("the API schema rejects unknown layouts, off-template positions and double booking a section", () => {
  const draft = { ...emptyDashboard("three"), name: "Test" };
  const chart = { ...widget, layout: templates.three.slots[0] };
  for (const candidate of [
    { ...draft, settings: { ...draft.settings, template: "unknown" } },
    { ...draft, widgets: [widget] },
    { ...draft, widgets: [chart, { ...chart, id: "other" }] },
  ]) assert.equal(dashboardConfigSchema.safeParse(candidate).success, false);
});

test("web resources and frames accept only bundled plans", () => {
  const frame = { type: "resource", id: "frame", title: "Plan", layout: widget.layout, display: "iframe", resource: "unit07" };
  for (const display of ["image", "iframe"]) {
    assert.ok(dashboardConfigSchema.safeParse({ ...config, widgets: [{ ...frame, display }] }).success);
  }
  for (const candidate of [{ ...frame, resource: "https://example.com" }, { ...frame, html: "<script>" }]) {
    assert.equal(dashboardConfigSchema.safeParse({ ...config, widgets: [candidate] }).success, false);
  }
});
