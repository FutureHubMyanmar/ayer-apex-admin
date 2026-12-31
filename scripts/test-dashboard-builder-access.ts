import { test } from "node:test";
import assert from "node:assert/strict";
import type { Session } from "next-auth";
import type { ManagementReport } from "../src/lib/server/management-report";
import { dashboardAccess, dashboardHref, dashboardPath } from "../src/lib/dashboard-builder/permissions";
import { formatDashboardValue } from "../src/lib/dashboard-builder/display";
import { sidebarDraft, sidebarGrants } from "../src/lib/sidebar-grants";
import { menuPages, sectionAvailable, sectionKey, sidebarModules } from "../src/lib/sidebar-menu";
import { readDashboard } from "../src/lib/server/dashboard-builder/read";
import { systemDashboards } from "../src/lib/server/dashboard-builder/system";
import { canReadPersonalDashboard, requireDashboardAccess, canEditDashboard } from "../src/lib/server/dashboard-builder/access";
import { builtInGroupAccess, canReadGroupedDashboard, canViewGroup, visibleDashboardGroups } from "../src/lib/server/dashboard-builder/groups";
import { projectDashboard, resolveWidgetData } from "../src/lib/server/dashboard-builder/data";
import { personalReportDashboards } from "../src/lib/server/dashboard-builder/reports";
import { dashboardMenuItems, financeDashboardCopy, financeDashboards } from "../src/lib/dashboard-builder/report-menu";
import { dashboardCatalog } from "../src/lib/dashboard-builder/catalog";
import { dashboardConfigSchema } from "../src/lib/dashboard-builder/schemas";
import { dashboardExport, exportSections, safeSpreadsheetText } from "../src/lib/server/dashboard-builder/export";
import type { dashboardWidgetData } from "../src/lib/server/dashboard-builder/data";
import ExcelJS from "exceljs";
import { prisma } from "../src/lib/prisma";

const session = (permissions: string[], active = true) =>
  ({ user: { id: "owner", role: "Manager", active, permissions } }) as Session;
const report = { monthly: [{ month: "2026-12", billed: 100, cash: 90, collected: 80, outstanding: 20, bills: 1 }] } as ManagementReport;

const base = ["reports", "dashboard.view"];
const mine = [...base, "dashboard.my.view"];
const system = [...base, "dashboard.system.view"];

test("dashboard groups grant access to assigned users or roles only", () => {
  const group = { ownerId: "other", name: "Finance", dashboards: ["one"], roles: ["Manager"], users: [] as string[] };
  assert.equal(canViewGroup(session(system), group), true);
  assert.equal(canViewGroup(session(mine, false), group), false);
  assert.equal(canViewGroup(session(base), group), false);
  assert.equal(canViewGroup(session(system), { ...group, roles: [] }), false);
  assert.equal(canViewGroup(session(mine), { ...group, roles: [], users: ["owner"] }), true);
  assert.equal(dashboardAccess(session([...mine, "dashboard.share"])).share, true);
  assert.equal(dashboardAccess(session([...system, "dashboard.share"])).share, false);
  assert.equal(dashboardAccess(session(mine)).share, false);
});

test("group listing and direct dashboard access follow assignments and ignore malformed groups", async () => {
  const original = prisma.setting.findMany;
  const groups = [
    { key: "dashboard-group:one", value: { ownerId: "other", name: "Role group", dashboards: ["one"], roles: ["Manager"], users: [] } },
    { key: "dashboard-group:two", value: { ownerId: "other", name: "Private", dashboards: ["two"], roles: [], users: ["someone-else"] } },
    { key: "dashboard-group:bad", value: { dashboards: ["three"], users: ["owner"] } },
  ];
  prisma.setting.findMany = (async () => groups) as unknown as typeof original;
  try {
    assert.deepEqual((await visibleDashboardGroups(session(system))).map(group => group.id), ["one"]);
    assert.equal(await canReadGroupedDashboard(session(system), "one"), true);
    assert.equal(await canReadGroupedDashboard(session(system), "two"), false);
    assert.equal(await canReadGroupedDashboard(session(system), "three"), false);
    assert.equal(await canReadGroupedDashboard(session(system, false), "one"), false);
  } finally {
    prisma.setting.findMany = original;
  }
});

const creator = session([...mine, "dashboard.create", "billing", "property", "maintenance", "visitors"]);

test("Executive Overview opens directly and report dashboards have stable, private, editable IDs", () => {
  assert.equal(dashboardHref("system-executive"), "/dashboard/reports/management-centre");
  const copies = personalReportDashboards(creator);
  assert.deepEqual(copies.map(d => d.name), [
    "Revenue & Collection by Bill Type", "Monthly Revenue Comparison", "Outstanding & Aging Analysis",
    "Tower-wise Financial Performance", "Occupancy Analysis", "Maintenance Performance", "Visitor Statistics",
  ]);
  assert.deepEqual(copies, personalReportDashboards(creator));
  assert.equal(new Set(copies.map(d => d.id)).size, 7);
  const others = personalReportDashboards({ ...creator, user: { ...creator.user, id: "another" } });
  for (const item of copies) {
    assert.equal(dashboardHref(item.id), dashboardPath + "/" + item.id);
    assert.ok(!others.some(d => d.id === item.id));
    assert.ok(canEditDashboard(creator, item.ownerId));
    const config = dashboardConfigSchema.parse(JSON.parse(JSON.stringify(item.config)));
    assert.equal(config.widgets.filter(w => w.type === "kpi").length, 4);
    assert.ok(config.widgets.some(w => w.type === "table"));
    assert.ok(config.widgets.some(w => w.type === "bar" || w.type === "line"));
  }
});

test("each report has its own link in report order, including after a rename", () => {
  const copies = personalReportDashboards(creator);
  const other = { id: "custom", name: copies[1].name };
  const items = [...copies].reverse().map(({ id, name }) => ({ id, name }));
  items.find(item => item.id === copies[2].id)!.name = "Edited aging";
  const menu = dashboardMenuItems([other, ...items], systemDashboards);
  assert.deepEqual(menu.other, [other]);
  assert.deepEqual(menu.standalone.map(d => d.id), ["system-executive", "system-operations"]);
  assert.deepEqual(menu.finance.map(d => d.id), copies.slice(0, 4).map(d => d.id));
  assert.deepEqual(menu.operations.map(d => d.id), copies.slice(4).map(d => d.id));
  assert.equal(menu.finance[2].name, "Edited aging");
  const links = [...menu.finance, ...menu.operations].map(d => dashboardHref(d.id));
  assert.equal(new Set(links).size, 7);
  assert.ok(links.every(link => link.startsWith(dashboardPath + "/report-") && !link.includes("?")));
  const available = dashboardMenuItems(items.filter(item => item.id !== copies[5].id));
  assert.deepEqual(available.operations.map(d => d.id), [copies[4].id, copies[6].id]);
});

test("each finance dashboard has a separate read-only fallback without duplicate links", async () => {
  const findGroups = prisma.setting.findMany;
  prisma.setting.findMany = (async () => []) as unknown as typeof findGroups;
  try {
  const copies = personalReportDashboards(creator);
  const menu = dashboardMenuItems([], systemDashboards);
  assert.deepEqual(menu.finance.map(d => d.name), copies.slice(0, 4).map(d => d.name));
  for (const [index, report] of financeDashboards.entries()) {
    const view = await readDashboard(session(system), report.id);
    assert.equal(view.editable, false);
    assert.deepEqual(view.config, copies[index].config);
    assert.equal(financeDashboardCopy(report.id, copies)?.id, copies[index].id);
  }
  const archived = dashboardMenuItems(copies.filter(item => item !== copies[2]), systemDashboards);
  assert.equal(archived.finance[2].id, "system-finance-aging");
  } finally {
    prisma.setting.findMany = findGroups;
  }
});

test("only authorized reports are initialized, with maintenance restricted to service managers", () => {
  assert.deepEqual(personalReportDashboards(session([...system, "billing"])), []);
  assert.deepEqual(personalReportDashboards(session([...mine, "billing"])), []);
  assert.equal(personalReportDashboards(session([...mine, "dashboard.create", "billing"])).length, 4);
  const staff = { ...creator, user: { ...creator.user, role: "Staff" } };
  assert.equal(personalReportDashboards(staff).length, 6);
  assert.deepEqual(resolveWidgetData(staff, report, "management.serviceSummary", ["preventiveSchedules"]), { status: "restricted" });
});

test("report widgets and exports keep weighted totals, month order, aging bands and full detail tables", () => {
  const input = {
    ...report, end: "2026-12-30", outstanding: 100,
    monthly: [{ month: "2026-11", billed: 80 }, ...report.monthly],
    byType: [{ type: "Water", billed: 100, collected: 80, outstanding: 20 }],
    aging: [{ id: "current", outstanding: 10 }, { id: "1-30", outstanding: 20 },
      { id: "90-plus", outstanding: 30 }, { id: "undated", outstanding: 40 }],
    towers: Array.from({ length: 12 }, (_, i) => ({ tower: String(i), bills: 1, billed: 10, collected: 5 })),
    occupancy: [{ tower: "A", units: 1, occupied: 1 }, { tower: "B", units: 9, occupied: 4 }],
    maintenance: [{ category: "Repair", requests: 4, completed: 3, open: 1 }], preventiveSchedules: null,
    visitors: [{ day: "2026-12-01", checkIns: 1 }, { day: "2026-12-02", checkIns: 2 }],
  } as unknown as ManagementReport;
  const [type, monthly, aging, towers, occupancy, maintenance, visitors] = personalReportDashboards(creator).map(({ config }) => {
    const result = projectDashboard(creator, config, input);
    const sections = exportSections(config, result);
    assert.equal(sections.length, config.widgets.length);
    return sections;
  });
  assert.equal(type[3].rows[0][0], 80);
  assert.equal(type[5].rows[0].at(-1), 80);
  assert.equal(monthly[3].rows[0][0], 25);
  assert.equal(monthly[5].rows[0][0], "2026-12");
  assert.equal(monthly[5].rows[1][2], "");
  assert.deepEqual(aging.slice(0, 4).map(s => s.rows[0][0]), [100, 50, 30, 40]);
  assert.equal(towers[4].rows.length, 10);
  assert.equal(towers[5].rows.length, 12);
  assert.equal(occupancy[0].rows[0][0], 50);
  assert.equal(maintenance[1].rows[0][0], 75);
  assert.equal(maintenance[3].rows[0][0], "—");
  assert.equal(visitors[0].rows[0][0], 3);
  assert.equal(visitors[5].rows[0][0], "2026-12-02");
  assert.equal(formatDashboardValue(25, "billingChange", "MMK"), "25.0%");
  assert.equal(formatDashboardValue(null, "billingChange", "MMK"), "—");
});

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
  const findGroups = prisma.setting.findMany;
  prisma.setting.findMany = (async () => []) as unknown as typeof findGroups;
  try {
  assert.equal(new Set(systemDashboards.map(item => item.id)).size, 5 + financeDashboards.length);
  for (const item of systemDashboards) {
    const operational = item.id.startsWith("system-operational-");
    if (operational) {
      await assert.rejects(readDashboard(session([...system, "dashboard.my.view"]), item.id), { status: 404 });
      continue;
    }
    const result = await readDashboard(session(system), item.id);
    assert.equal(result.editable, false);
    const config = dashboardConfigSchema.parse(result.config);
    assert.ok(config.widgets.length > 0);
    for (const widget of config.widgets) {
      if (!("sourceKey" in widget)) continue;
      const fields = widget.type === "kpi" ? [widget.measure] : [widget.dimension, ...widget.measures];
      assert.equal(resolveWidgetData(session(system), report, widget.sourceKey, fields).status, "restricted");
    }
    if (!operational && item.id.startsWith("system-") && !item.id.startsWith("system-finance")) {
      await assert.rejects(readDashboard(session([...mine, "dashboard.editAny"]), item.id), { status: 404 });
    }
  }
  const findDashboard = prisma.dashboard.findUnique;
  prisma.dashboard.findUnique = (async () => ({ ownerId: "other", archivedAt: null, published: false })) as unknown as typeof findDashboard;
  try {
    await assert.rejects(readDashboard(session(system), "private-id"), { status: 404 });
  } finally {
    prisma.dashboard.findUnique = findDashboard;
  }
  await assert.rejects(readDashboard(session(system), "system-missing"), { status: 404 });
  } finally {
    prisma.setting.findMany = findGroups;
  }
});

test("built-in groups preserve existing access until assignments are configured", async () => {
  const original = prisma.setting.findMany;
  let rows: { key: string; value: unknown }[] = [];
  prisma.setting.findMany = (async () => rows) as unknown as typeof original;
  try {
    assert.deepEqual(await builtInGroupAccess(session(system)), {
      "builtin-system": true, "builtin-financial": true, "builtin-operational": false,
    });
    rows = [{ key: "dashboard-group:builtin-financial", value: { roles: ["Accountant"], users: [] } }];
    assert.equal((await builtInGroupAccess(session(system)))["builtin-financial"], false);
    await assert.rejects(readDashboard(session(system), "system-finance"), { status: 404 });
    const accountant = { ...session(mine), user: { ...session(mine).user, role: "Accountant" } };
    assert.equal((await builtInGroupAccess(accountant))["builtin-financial"], true);
    assert.equal((await readDashboard(accountant, "system-finance")).editable, false);
    rows = [{ key: "dashboard-group:builtin-financial", value: { roles: [], users: ["owner"] } }];
    assert.equal((await builtInGroupAccess(session(mine)))["builtin-financial"], true);
    rows = [{ key: "dashboard-group:builtin-operational", value: { roles: [], users: ["owner"] } }];
    assert.equal((await readDashboard(session(mine), "system-operational-occupancy")).editable, false);
    rows = [{ key: "dashboard-group:builtin-operational", value: { roles: [], users: ["someone-else"] } }];
    await assert.rejects(readDashboard(session(mine), "system-operational-occupancy"), { status: 404 });
    rows = [{ key: "dashboard-group:builtin-financial", value: { roles: "bad", users: [] } }];
    assert.equal((await builtInGroupAccess(session(system)))["builtin-financial"], false);
  } finally {
    prisma.setting.findMany = original;
  }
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
