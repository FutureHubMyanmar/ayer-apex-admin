import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Session } from "next-auth";
import { Prisma } from "@prisma/client";
import { dashboardScope, summarizeRecords, type SummaryDelegate } from "../src/lib/server/dashboard-summary";
import { menuSummary } from "../src/lib/client/menu-summary";
import { QueryClient } from "@tanstack/react-query";
import { loadMenuData } from "../src/lib/client/menu-navigation";
import { menuQueries } from "../src/lib/client/menu-page";
import { menuDashboards, vipVisitor, visibleDashboardNavigation, visibleDashboardSources } from "../src/lib/menu-dashboards";

test("executive navigation prefetches only the active visitor panel and keeps report data separate", async t => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  t.after(() => client.clear());
  const calls: string[] = [];
  const panel = { visitorActivity: { activeVisitors: [] }, queues: { visitorApprovalsPending: 0 } };
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    return Response.json(panel);
  });
  const admin = session("Admin", ["visitors"]);
  loadMenuData(client, admin, "/dashboard");
  await new Promise(resolve => setImmediate(resolve));
  loadMenuData(client, admin, "/dashboard");
  assert.deepEqual(calls, ["/api/dashboard?view=active-visitors"]);
  assert.deepEqual(client.getQueryData(["dashboard", "active-visitors"]), panel);
  assert.equal(client.getQueryData(["dashboard"]), undefined);
});

test("dashboard navigation reuses cached reads across all listed modules", async t => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  t.after(() => client.clear());
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    return Response.json({ rows: [], total: 0 });
  });
  const modules = ["residents", "billing", "maintenance", "visitors", "amenities", "staff",
    "communication", "documents", "reports", "master-setting", "user-management"];
  const sources = modules.flatMap(key => menuDashboards[key].sources);
  const admin = session("Admin", ["maintenance", "reports", ...sources.flatMap(s => s.permission ? [s.permission] : [])]);
  const links = new Set([...modules.map(key => "/dashboard/overview/" + key), ...sources.map(s => s.href),
    ...modules.flatMap(key => menuDashboards[key].links?.map(link => link.href) ?? []), vipVisitor.href]);
  for (const href of links) {
    loadMenuData(client, admin, href, "mm");
    await new Promise(resolve => setImmediate(resolve));
  }
  const count = calls.length;
  for (const href of links) loadMenuData(client, admin, href, "mm");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, count);
  assert.ok(calls.includes("/api/menu-list/staff?page=1&lang=my"));
  for (const resource of ["staff", "visitors"]) {
    await client.fetchQuery(menuQueries(resource).metadata);
    assert.deepEqual(calls.filter(url => url.startsWith("/api/menu-list/" + resource + "?metadata=")),
      ["/api/menu-list/" + resource + "?metadata=1"]);
  }
  assert.equal(calls.length, count);
  assert.ok(calls.includes("/api/menu-list/visitors?page=1&lang=my"));
  assert.ok(calls.includes("/api/menu-list/visitor-approvals?page=1&f.status=All"));
  assert.ok(calls.includes("/api/reports/occupancy?page=1"));
});

test("overview cards and trend share a request and a denied card fails independently", async t => {
  const calls: string[] = [];
  Object.defineProperty(globalThis, "window", { configurable: true, value: {} });
  t.after(() => { Reflect.deleteProperty(globalThis, "window"); });
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    return Response.json({
      visitors: { data: { total: 20, trend: [{ month: "2026-11", value: 4 }] } },
      deliveries: { data: { total: 10 } },
      users: { status: 403, error: "Forbidden" },
    });
  });
  const [visitors, deliveries, trend] = await Promise.all([
    menuSummary("/api/resources/visitors/summary"),
    menuSummary("/api/resources/deliveries/summary"),
    menuSummary("/api/resources/visitors/summary", true),
    assert.rejects(menuSummary("/api/resources/users/summary"), { status: 403 }),
  ]);
  assert.deepEqual(calls, ["/api/resources/visitors/summary?trend=1&also=deliveries&also=users"]);
  assert.equal(visitors.total, 20);
  assert.equal(deliveries.total, 10);
  assert.equal(trend.trend[0].value, 4);
});
import { resources } from "../src/lib/server/resources";
import { appDayjs } from "../src/lib/date-time";
import { BOOKING_KINDS } from "../src/lib/amenity-calendar";
import { bookingStatusColor, bookingStatuses } from "../src/lib/amenity-booking-status";
import { visitorForms } from "../src/lib/client/fields/visitors";
import { serializeRow } from "../src/lib/server/crud";
import { filterMenuRows } from "../src/lib/server/menu-filter";

test("amenity booking forms and filters use one status for each legacy booking outcome", async () => {
  assert.deepEqual(bookingStatuses.map(bookingStatusColor), ["orange", "green", "red", "blue"]);
  assert.equal(bookingStatusColor("Confirmed"), bookingStatusColor("Approved"));
  assert.equal(bookingStatusColor("Rejected"), bookingStatusColor("Cancelled"));
  for (const kind of BOOKING_KINDS) {
    const resource = `${kind.toLowerCase()}-bookings`;
    const def = resources[resource];
    const statusField = visitorForms[resource].fields.find(field => field.name === "status");
    assert.deepEqual(statusField?.options, ["Pending", "Approved", "Cancelled", "Completed"]);

    const rows = ["Confirmed", "Approved", "Rejected", "Cancelled"].map(status => serializeRow(def, {
      id: status, code: status, status, startAt: new Date("2026-12-22T00:00:00Z"),
    }, { symbol: "$", position: "before" }));
    const filter = (status: string) => filterMenuRows(rows, resource, new URLSearchParams({ "f.status": status })).map(row => row.id);
    assert.deepEqual(filter("Approved"), ["Confirmed", "Approved"]);
    assert.deepEqual(filter("Cancelled"), ["Rejected", "Cancelled"]);
    assert.equal(rows[0]._raw.status, "Confirmed");

    const tx = {} as Prisma.TransactionClient;
    const save = def.toData!;
    assert.deepEqual(await save({ status: "Approved", note: "Updated note" }, tx, { status: "Confirmed" }), { note: "Updated note" });
    assert.deepEqual(await save({ status: "Cancelled" }, tx, { status: "Rejected" }), {});
    assert.deepEqual(await save({ status: "Confirmed" }, tx, { status: "Pending" }), { status: "Approved" });
  }
});

const session = (role = "Staff", permissions = ["maintenance"]): Session => ({
  user: { id: "dashboard-test-user", role, permissions, active: true }, expires: "2099-01-01",
});

test("navigation reuses in-flight list reads, for assigned tasks and More without fetching the full request list", async t => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
  t.after(() => client.clear());
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    return Response.json([]);
  });
  const staff = session();
  loadMenuData(client, staff, "/dashboard/maintenance/orders");
  const tasks = menuQueries("work-orders", { page: 1, filters: { status: "Pending" } });
  await Promise.all([client.fetchQuery(tasks.metadata), client.fetchQuery(tasks.page)]);
  loadMenuData(client, staff, "/dashboard/maintenance/orders");
  loadMenuData(client, staff, "/dashboard/billing/entertainment");
  const bills = menuQueries("entertainment-bills", { page: 1, size: 10, sort: null });
  await Promise.all([client.fetchQuery(bills.metadata), client.fetchQuery(bills.page)]);
  assert.deepEqual(calls, [
    "/api/menu-list/work-orders?metadata=1", "/api/menu-list/work-orders?page=1&f.status=Pending",
    "/api/menu-list/entertainment-bills?metadata=1", "/api/menu-list/entertainment-bills?page=1",
  ]);
});

test("navigation uses report and visitor endpoints and skips restricted or inactive links", async t => {
  const client = new QueryClient();
  t.after(() => client.clear());
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    return Response.json([]);
  });
  loadMenuData(client, null, "/dashboard/documents/list");
  loadMenuData(client, session(), "/dashboard/maintenance/complaints");
  loadMenuData(client, session("Staff", []), "/dashboard/visitors/vip-visitor");
  loadMenuData(client, session(), "/dashboard/reports/occupancy");
  loadMenuData(client, session(), "/dashboard/visitors/history");
  loadMenuData(client, session(), "/dashboard/visitors/registration");
  assert.deepEqual(calls, ["/api/reports/occupancy?page=1",
    "/api/menu-list/visitors?metadata=1", "/api/menu-list/visitors?page=1",
    "/api/menu-list/visitor-passes?metadata=1", "/api/menu-list/visitor-passes?page=1", "/api/visitor-dashboard/registration"]);
});

test("dashboard aggregates retain fixed booking filters and assigned-staff visibility", () => {
  const staff = { userId: "dashboard-test-user", status: "Active" };
  const assigned = { OR: [{ staff }, { assignees: { some: { staff } } }, { technician: { mobileStaff: staff } }] };
  assert.deepEqual(dashboardScope(resources["gym-bookings"], session("Staff", ["amenities"])), { AND: [{ kind: "GYM" }, {}] });
  assert.deepEqual(dashboardScope(resources["maintenance-requests"], session()), {
    AND: [{ category: { not: "VIP-Visitor" } }, { workOrders: { some: assigned } }],
  });
  assert.deepEqual(dashboardScope(resources["work-orders"], session()), {
    AND: [{ parkingId: null }, assigned],
  });
  assert.deepEqual(dashboardScope(resources["work-orders"], session("Manager")), { AND: [{ parkingId: null }, {}] });
});

test("summary permission checks cannot bypass maintenance or staff restrictions", () => {
  for (const name of ["maintenance-requests", "work-orders", "preventive-tasks", "complaints"]) {
    assert.throws(() => dashboardScope(resources[name], session("Admin", [])), /permission/);
  }
  assert.throws(() => dashboardScope(resources["preventive-tasks"], session()), /permission/);
  assert.throws(() => dashboardScope(resources.staff, session()), /permission/);
  assert.doesNotThrow(() => dashboardScope(resources["preventive-tasks"], session("Manager")));
});

test("six-month summaries count all records using Myanmar calendar boundaries", async () => {
  const scope = { kind: "GYM" };
  const dates = [
    new Date("2026-10-31T17:29:59.999Z"), // Oct 31, 23:59:59 MMT
    new Date("2026-10-31T17:30:00.000Z"), // Nov 1, 00:00 MMT
    new Date("2026-11-30T17:29:59.999Z"), // Nov 30, 23:59:59 MMT
    new Date("2026-11-30T17:30:00.000Z"), // Dec 1, 00:00 MMT
  ];
  let countCalls = 0;
  const delegate: SummaryDelegate = {
    count: async ({ where }) => {
      countCalls++;
      if (!where.AND) {
        assert.deepEqual(where, scope);
        return 6002; // Not a truncated list of at most 5,000 records.
      }
      const [fixed, filter] = where.AND as [unknown, { createdAt: { gte: Date; lt: Date } }];
      assert.deepEqual(fixed, scope);
      const { gte, lt } = filter.createdAt;
      assert.equal(appDayjs(gte).format("DD HH:mm"), "01 00:00");
      assert.equal(appDayjs(lt).format("DD HH:mm"), "01 00:00");
      return dates.filter(date => date >= gte && date < lt).length;
    },
    groupBy: async args => {
      assert.deepEqual(args, { by: ["status"], where: scope, _count: { _all: true } });
      return [{ status: "Pending", _count: { _all: 2 } }, { status: "Approved", _count: { _all: 6000 } }];
    },
  };
  const result = await summarizeRecords(delegate, {
    where: scope, dateField: "createdAt", statusField: "status", trend: true,
    now: new Date("2026-11-17T00:00:00Z"),
  });
  assert.equal(result.total, 6002);
  assert.equal(result.thisMonth, 2);
  assert.equal(result.activity, "created");
  assert.deepEqual(result.statuses, [{ name: "Approved", value: 6000 }, { name: "Pending", value: 2 }]);
  assert.deepEqual(result.trend.map(item => item.month), ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
  assert.deepEqual(result.trend.map(item => item.value), [0, 0, 0, 0, 1, 2]);
  assert.equal(countCalls, 6);
  assert.deepEqual(Object.keys(result).sort(), ["activity", "generatedAt", "statuses", "thisMonth", "total", "trend"]);
});

test("lightweight cards skip trend queries and models without statuses skip grouping", async () => {
  let calls = 0;
  const delegate: SummaryDelegate = {
    count: async () => { calls++; return 0; },
    groupBy: async () => { throw new Error("No status field exists"); },
  };
  const result = await summarizeRecords(delegate, {
    where: {}, dateField: "updatedAt", activity: "updated", trend: false,
  });
  assert.equal(calls, 2);
  assert.equal(result.activity, "updated");
  assert.deepEqual(result.trend, []);
  assert.deepEqual(result.statuses, []);
  assert.equal(result.total, 0);
});

test("aggregate menus and link-only settings have valid endpoints and navigation targets", () => {
  assert.equal(Object.keys(menuDashboards).length, 14);
  for (const [key, config] of Object.entries(menuDashboards)) {
    if (key === "developer-setting") assert.ok(config.links?.length);
    else assert.ok(config.sources.length);
    assert.equal(new Set(config.sources.map(source => source.id)).size, config.sources.length);
    for (const source of config.sources) {
      assert.ok(source.url.startsWith("/api/"), source.url);
      assert.ok(source.href.startsWith("/dashboard/"), source.href);
      assert.ok(existsSync(join("src/app/(dashboard)", source.href, "page.tsx")), source.href);
      if (!source.url.startsWith("/api/resources/")) continue;
      const def = resources[source.id];
      assert.ok(def, source.id);
      const model = Prisma.dmmf.datamodel.models.find(item =>
        item.name.charAt(0).toLowerCase() + item.name.slice(1) === def.model);
      assert.ok(model?.fields.some(field => ["createdAt", "timestamp"].includes(field.name)), source.id);
    }
    for (const link of config.links ?? []) {
      assert.ok(existsSync(join("src/app/(dashboard)", link.href, "page.tsx")), link.href);
    }
  }

});

test("dashboard shortcuts do not reveal manager-only maintenance sections to staff", () => {
  assert.deepEqual(visibleDashboardSources(menuDashboards.maintenance, session()).map(source => source.id), ["maintenance-requests", "work-orders"]);
  assert.equal(visibleDashboardSources(menuDashboards.maintenance, session("Manager")).length, 4);
  assert.deepEqual(visibleDashboardSources(menuDashboards.maintenance, session("Admin", [])), []);
  assert.deepEqual(visibleDashboardSources(menuDashboards.staff, session()).map(source => source.id), ["attendance", "shifts"]);
  assert.deepEqual(menuDashboards.reports.sources.map(source => source.id), ["payments", "units", "maintenance-requests", "visitors"]);
  assert.deepEqual(visibleDashboardSources(menuDashboards.reports, session("Staff", [])).map(source => source.id), ["payments", "units", "visitors"]);
  assert.deepEqual(visibleDashboardSources(menuDashboards.property, null), []);
});

test("VIP Visitor follows Visitor registration and retains service access checks", () => {
  const href = "/dashboard/visitors/vip-visitor";
  const items = visibleDashboardNavigation(menuDashboards.visitors, session());
  const index = items.findIndex(item => item.href === "/dashboard/visitors/registration");
  assert.ok(index >= 0);
  assert.equal(items[index + 1].href, href);
  assert.equal(items[index + 1].label[0], "VIP Visitor");
  assert.ok(!visibleDashboardNavigation(menuDashboards.visitors, session("Staff", [])).some(item => item.href === href));
  assert.ok(!visibleDashboardNavigation(menuDashboards.maintenance, session()).some(item => item.href.includes("vip")));
  assert.deepEqual(visibleDashboardNavigation(menuDashboards.maintenance, session("Staff", [])), []);
  assert.equal(menuDashboards.maintenance.sources.length, 4);
});
