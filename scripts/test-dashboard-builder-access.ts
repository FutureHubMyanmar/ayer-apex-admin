import { test } from "node:test";
import assert from "node:assert/strict";
import type { Session } from "next-auth";
import type { ManagementReport } from "../src/lib/server/management-report";
import { dashboardAccess, dashboardPath } from "../src/lib/dashboard-builder/permissions";
import { sidebarDraft, sidebarGrants } from "../src/lib/sidebar-grants";
import { menuPages, sectionAvailable, sectionKey, sidebarModules } from "../src/lib/sidebar-menu";
import { readDashboard } from "../src/lib/server/dashboard-builder/read";
import { systemDashboards } from "../src/lib/server/dashboard-builder/system";
import { canReadPersonalDashboard, requireDashboardAccess, canEditDashboard } from "../src/lib/server/dashboard-builder/access";
import { resolveWidgetData } from "../src/lib/server/dashboard-builder/data";
import { dashboardCatalog } from "../src/lib/dashboard-builder/catalog";
import { dashboardConfigSchema } from "../src/lib/dashboard-builder/schemas";
import { dashboardExport, exportSections, safeSpreadsheetText } from "../src/lib/server/dashboard-builder/export";
import type { dashboardWidgetData } from "../src/lib/server/dashboard-builder/data";
import ExcelJS from "exceljs";

const session = (permissions: string[], active = true) =>
  ({ user: { id: "owner", role: "Manager", active, permissions } }) as Session;
const report = { monthly: [{ month: "2026-12", billed: 100, cash: 90, collected: 80, outstanding: 20, bills: 1 }] } as ManagementReport;

const base = ["reports", "dashboard.view"];
const mine = [...base, "dashboard.my.view"];
const system = [...base, "dashboard.system.view"];

test("menu requires an active user, Reports, Management Dashboard and at least one group", () => {
  assert.ok(sidebarModules.find(module => module.href === dashboardPath));
  for (const permissions of [[], ["reports"], base, ["dashboard.view", "dashboard.system.view"], ["reports", "dashboard.my.view"]]) {
    assert.equal(sectionAvailable(dashboardPath, session(permissions)), false);
    assert.throws(() => requireDashboardAccess(session(permissions)), { status: 403 });
  }
  assert.equal(sectionAvailable(dashboardPath, session(system, false)), false);
  for (const permissions of [mine, system]) {
    assert.equal(sectionAvailable(dashboardPath, session(permissions)), true);
    assert.deepEqual(menuPages(dashboardPath, session(permissions), false), []);
  }
});

test("showing the sidebar menu gives the minimum group access and preserves system-only roles", () => {
  const key = sectionKey(dashboardPath);
  for (const permissions of [[], system]) {
    const rules = sidebarGrants("Manager", false, permissions);
    const draft = sidebarDraft({ permissions, hidden: [key] }, rules, { [key]: true });
    assert.deepEqual([...draft.permissions].sort(), [...(permissions.length ? system : mine)].sort());
    assert.equal(draft.hidden.has(key), false);
  }
});

test("personal read, editing, export and archive are separate from system access", () => {
  const viewer = session(mine);
  assert.equal(canReadPersonalDashboard(viewer, "owner"), true);
  assert.equal(canReadPersonalDashboard(viewer, "other"), false);
  assert.equal(canEditDashboard(viewer, "owner"), false);
  assert.equal(canEditDashboard(session([...mine, "dashboard.create"]), "owner"), true);
  assert.equal(canEditDashboard(session([...mine, "dashboard.create"]), "other"), false);
  assert.equal(canEditDashboard(session([...mine, "dashboard.editAny"]), "other"), true);
  assert.equal(canEditDashboard(session([...mine, "dashboard.editAny"], false), "other"), false);
  assert.equal(canReadPersonalDashboard(session([...system, "dashboard.editAny"]), "other"), false);
  assert.throws(() => requireDashboardAccess(session([...system, "dashboard.create"]), "create"), { status: 403 });
  assert.throws(() => requireDashboardAccess(viewer, "export"), { status: 403 });
  assert.throws(() => requireDashboardAccess(session([...mine, "dashboard.archive"]), "archive"), { status: 403 });
  assert.equal(dashboardAccess(session([...system, "dashboard.export"])).export, true);
  assert.equal(dashboardAccess(session([...mine, "dashboard.archive", "dashboard.create"])).archive, true);
});

test("system views are read-only, valid and denied without their group permission", async () => {
  assert.equal(new Set(systemDashboards.map(item => item.id)).size, 3);
  for (const item of systemDashboards) {
    const result = await readDashboard(session(system), item.id);
    assert.equal(result.editable, false);
    const config = dashboardConfigSchema.parse(result.config);
    assert.ok(config.widgets.length > 0);
    for (const widget of config.widgets) {
      if (!("sourceKey" in widget)) continue;
      const fields = widget.type === "kpi" ? [widget.measure] : [widget.dimension, ...widget.measures];
      assert.equal(resolveWidgetData(session(system), report, widget.sourceKey, fields).status, "restricted");
    }
    await assert.rejects(readDashboard(session([...mine, "dashboard.editAny"]), item.id), { status: 403 });
  }
  await assert.rejects(readDashboard(session(system), "private-id"), { status: 403 });
  await assert.rejects(readDashboard(session(system), "system-missing"), { status: 404 });
});

test("source permission and approved fields are enforced before rows are returned", () => {
  assert.deepEqual(resolveWidgetData(session(["reports"]), report, "management.monthly", ["cash"]), { status: "restricted" });
  assert.deepEqual(resolveWidgetData(session(["reports", "billing"]), report, "management.monthly", ["secret"]), { status: "configuration_error" });
  assert.deepEqual(resolveWidgetData(session(["reports", "billing"]), report, "management.monthly", ["month", "cash"]),
    { status: "success", rows: [{ month: "2026-12", cash: 90 }] });
});

test("summary filters run after access checks and do not expose filter-only fields", () => {
  const input = { monthly: [
    { month: "2026-10", billed: 80, cash: 20 },
    { month: "2026-11", billed: 100, cash: 30 },
    { month: "2026-12", billed: 120, cash: 40 },
  ] } as ManagementReport;
  const filters = [
    { field: "month", operator: "contains" as const, value: "2026" },
    { field: "billed", operator: "gte" as const, value: 100 },
  ];
  assert.deepEqual(resolveWidgetData(session(["reports", "billing"]), input, "management.monthly", ["cash"], filters),
    { status: "success", rows: [{ cash: 30 }, { cash: 40 }] });
  assert.deepEqual(resolveWidgetData(session(["reports"]), input, "management.monthly", ["cash"], filters),
    { status: "restricted" });
  assert.deepEqual(resolveWidgetData(session(["reports", "billing"]), input, "management.monthly", ["cash"],
    [{ field: "secret", operator: "eq", value: "x" }]), { status: "configuration_error" });
  assert.deepEqual(resolveWidgetData(session(["reports", "billing"]), input, "management.monthly", ["cash"],
    [{ field: "billed", operator: "contains", value: "100" }]), { status: "configuration_error" });
});

test("every field offered by the editor exists in the server source allowlist", () => {
  const empty = {
    monthly: [], weekly: [], aging: [], byType: [], towers: [], occupancy: [], maintenance: [], visitors: [],
  } as unknown as ManagementReport;
  const editor = session(["reports", "billing", "property", "maintenance", "visitors"]);
  for (const [key, source] of Object.entries(dashboardCatalog)) {
    const result = resolveWidgetData(editor, empty, key, [...source.dimensions, ...source.measures]);
    assert.equal(result.status, "empty", key);
  }
});

test("exports omit restricted widgets and escape spreadsheet formulas", async () => {
  const appearance = { color: "#148777", showLegend: true, showDataLabels: false, format: "number" };
  const layout = { x: 0, y: 0, w: 6, h: 4 };
  const config = dashboardConfigSchema.parse({
    schemaVersion: 1, name: "=Untrusted title", description: "",
    settings: { columns: 12, refreshSeconds: 0, defaultPeriod: "current-month", defaultTowerId: null, showFilters: true },
    widgets: [
      { id: "public", type: "table", title: "=Untrusted", sourceKey: "management.monthly", dimension: "month", measures: ["cash"], useGlobalFilters: true, appearance, layout },
      { id: "secret", type: "kpi", title: "Confidential KPI", sourceKey: "management.monthly", measure: "cash", useGlobalFilters: true, appearance, layout },
    ],
  });
  const data = {
    generatedAt: "2026-12-24T00:00:00.000Z", currency: "MMK", buildings: [{ id: "a", name: "Tower A" }],
    widgets: {
      public: { status: "success", rows: [{ month: "+Malicious", cash: 42 }] },
      secret: { status: "restricted" },
    },
  } as unknown as Awaited<ReturnType<typeof dashboardWidgetData>>;
  assert.equal(exportSections(config, data).length, 1);
  assert.equal(safeSpreadsheetText("\tDanger"), "'\tDanger");
  const csv = new TextDecoder().decode(await dashboardExport(config, data, { month: "2026-12", tower: "a" }, "csv"));
  assert.match(csv, /'=Untrusted/);
  assert.match(csv, /'\+Malicious/);
  assert.doesNotMatch(csv, /Confidential KPI/);
  const file = await dashboardExport(config, data, { month: "2026-12", tower: "a" }, "xlsx");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(new Uint8Array(file).buffer);
  assert.equal(workbook.worksheets.length, 2);
  assert.equal(workbook.getWorksheet("Widget 1")?.getCell("A1").value, "'=Untrusted");
  assert.equal(workbook.getWorksheet("Widget 1")?.getCell("A3").value, "'+Malicious");
  assert.equal(workbook.getWorksheet("Widget 1")?.getCell("B3").value, 42);
});
