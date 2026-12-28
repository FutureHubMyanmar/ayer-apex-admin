import test from "node:test";
import assert from "node:assert/strict";
import { chartSeries } from "../src/lib/module-chart-series";
import {
  defaultModuleChart,
  readableCharts,
  moduleDefinition,
  type ModuleValues,
} from "../src/lib/configured-modules";
import { nativeTemplate } from "../src/lib/native-modules";

test("chart groups use visible rows and numeric values, including zero", () => {
  const chart = { ...defaultModuleChart, group: "team", valueField: "amount" };
  const rows: { state: string; values: ModuleValues }[] = [
    { state: "Open", values: { team: "A", amount: 0 } },
    { state: "Open", values: { team: "A", amount: 10 } },
    { state: "Done", values: { team: "A" } },
    { state: "Done", values: { team: "B", amount: -2 } },
  ];
  assert.deepEqual(
    chartSeries(chart, rows).map((d) => d.value),
    [3, 1],
  );
  for (const [measure, expected] of [
    ["sum", 10],
    ["average", 5],
    ["minimum", 0],
    ["maximum", 10],
  ] as const)
    assert.equal(chartSeries({ ...chart, measure }, rows)[0].value, expected);
});
test("a chart cannot use an unreadable field or sum a text field", () => {
  const chart = {
    ...defaultModuleChart,
    measure: "sum" as const,
    group: "category",
    valueField: "amount",
  };
  assert.deepEqual(readableCharts([chart], [{ key: "category" }]), []);
  assert.deepEqual(readableCharts([chart], [{ key: "amount" }]), []);
  assert.deepEqual(
    readableCharts([chart], [{ key: "category" }, { key: "amount" }]),
    [chart],
  );
  assert.equal(
    moduleDefinition.safeParse({
      ...nativeTemplate("expenses"),
      charts: [{ ...chart, valueField: "vendor" }],
    }).success,
    false,
  );
});

test("dashboard layouts round trip through module definitions and older drafts still open", async () => {
  const { dashboardLayouts, chartSpan, layoutOptions } = await import("../src/lib/module-layout");
  const draft = nativeTemplate("expenses");
  assert.ok(moduleDefinition.safeParse(draft).success);
  for (const layout of dashboardLayouts) {
    assert.equal(moduleDefinition.parse({ ...draft, layout }).layout, layout);
    const pattern = layoutOptions[layout].spans;
    assert.equal(pattern.reduce((total, span) => total + span, 0) % 12, 0);
    assert.equal(chartSpan(layout, pattern.length), pattern[0]);
  }
  assert.equal(moduleDefinition.safeParse({ ...draft, layout: "unknown" }).success, false);
});

test("published count charts retain width and height while hiding unused value fields", () => {
  const chart = { ...defaultModuleChart, valueField: "private", span: 7, height: 365 };
  const definition = { ...nativeTemplate("expenses"), charts: [chart] };
  const parsed = moduleDefinition.parse(definition);
  assert.deepEqual(readableCharts(parsed.charts, []), [{ ...defaultModuleChart, span: 7, height: 365 }]);
  for (const invalid of [{span: 13}, {span: 2}, {height: 219}, {height: 621}]) {
    assert.equal(moduleDefinition.safeParse({ ...definition, charts: [{...chart, ...invalid}] }).success, false);
  }
});
