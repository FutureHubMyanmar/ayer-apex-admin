// Read-only checks against a local database with demo rows.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Session } from "next-auth";
import { prisma } from "../src/lib/prisma";
import { vipPage, vipImages } from "../src/lib/server/vip-list";
import { visitorLog } from "../src/lib/server/visitor-log";
import { DEFAULT_PAGE_SIZE } from "../src/lib/pagination";

const admin = { user: { active: true, role: "Admin", permissions: ["maintenance"] } } as Session;
const staff = { user: { ...admin.user, role: "Staff", id: "pagination-test-unassigned" } } as Session;

test("VIP pagination, search, visibility and Live Log", async t => {
  t.after(() => prisma.$disconnect());
  const first = await vipPage(admin, new URLSearchParams());
  assert.equal(first.rows.length, Math.min(DEFAULT_PAGE_SIZE, first.total));
  const custom = await vipPage(admin, new URLSearchParams("size=5"));
  assert.equal(custom.rows.length, Math.min(5, first.total));
  assert.ok(first.rows.every(row => !("path" in row) && !("_raw" in row)));
  if (first.rows.length) {
    const row = first.rows[0];
    const date = row.requestDateTime.slice(0, 10);
    const search = new URLSearchParams({ q: row.code, start: date, end: date });
    assert.ok((await vipPage(admin, search)).rows.some(item => item.id === row.id));
    assert.equal((await vipPage(staff, search)).total, 0);
    assert.deepEqual(await vipImages(staff, [row.id]), {});
    const byStatus = new URLSearchParams({ q: row.status, size: "1", page: "999999" });
    const last = await vipPage(admin, byStatus);
    assert.equal(last.page, last.total);
    assert.equal(last.rows.length, 1);
  }
  if (first.total > DEFAULT_PAGE_SIZE) {
    const second = await vipPage(admin, new URLSearchParams("page=2"));
    assert.equal(new Set([...first.rows, ...second.rows].map(row => row.id)).size, Math.min(2 * DEFAULT_PAGE_SIZE, first.total));
  }
  await assert.rejects(vipPage(admin, new URLSearchParams("page=0")), /Invalid/);
  await assert.rejects(visitorLog(new URLSearchParams("take=251")), /Invalid/);
  const start = await visitorLog(new URLSearchParams("take=5"));
  const more = await visitorLog(new URLSearchParams("take=10&skip=5"));
  const combined = await visitorLog(new URLSearchParams("take=15"));
  assert.deepEqual([...start.rows, ...more.rows], combined.rows);
  const checked = await visitorLog(new URLSearchParams("tab=checked-in"));
  assert.ok(checked.rows.every(row => row.kind === "visitor" && row.status === "Checked In"));
});
