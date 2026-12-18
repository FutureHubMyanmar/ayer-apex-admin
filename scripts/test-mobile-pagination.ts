import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { GET as getInvites } from "../src/app/api/mobile/invites/route";
import { GET as getRequests } from "../src/app/api/mobile/requests/route";
import { prisma } from "../src/lib/prisma";
import { issueToken } from "../src/lib/server/mobile-auth";
import { mobilePage, mobilePageOptions } from "../src/lib/server/mobile-pagination";

test("mobile lists return up to ten records and stop at the last page", () => {
  const rows = Array.from({ length: 21 }, (_, index) => ({ id: String(index + 1) }));
  const first = mobilePage(rows, { limit: 10, after: null, filter: "all" }, row => row.id);
  assert.equal(first.items.length, 10);
  assert.equal(first.nextCursor, "10");

  const second = mobilePage(rows, { limit: 10, after: first.nextCursor, filter: "all" }, row => row.id);
  assert.equal(second.items.length, 10);
  assert.equal(second.items[0].id, "11");
  assert.equal(second.nextCursor, "20");

  const last = mobilePage(rows, { limit: 10, after: second.nextCursor, filter: "all" }, row => row.id);
  assert.deepEqual(last, { items: [{ id: "21" }], nextCursor: null, totalCount: 21 });
});

test("pagination is opt-in and rejects oversized or stale requests", () => {
  assert.equal(mobilePageOptions(new URLSearchParams("group=maintenance")), null);
  assert.throws(() => mobilePageOptions(new URLSearchParams("limit=11")), { status: 400 });
  assert.throws(
    () => mobilePage([{ id: "current" }], { limit: 10, after: "removed", filter: "all" }, row => row.id),
    { status: 409 },
  );
});

function residentHeaders(context: TestContext) {
  const originalSecret = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = "mobile-pagination-test";
  context.after(() => {
    if (originalSecret === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = originalSecret;
  });
  const residents = prisma.resident;
  const previousResidentLookup = residents.findUnique;
  Object.assign(residents, { findUnique: async () => ({
    id: "resident", unitId: "unit", status: "Active", appPassword: "test-hash",
  }) });
  context.after(() => { residents.findUnique = previousResidentLookup; });
  return { authorization: `Bearer ${issueToken("resident", "test-hash")}` };
}

test("visitor history sends only its requested page and keeps the total count", async (context) => {
  const headers = residentHeaders(context);
  const visitDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const rows = Array.from({ length: 21 }, (_, index) => ({
    id: String(index + 1), code: `VP-${index + 1}`, visitorName: `Guest ${index + 1}`,
    status: "Active", purpose: "Guest", phone: null, vehicleNo: null,
    validFrom: visitDate, validTo: visitDate, createdAt: new Date(),
  }));
  const passes = prisma.visitorPass;
  const previousPassLookup = passes.findMany;
  Object.assign(passes, { findMany: async () => rows });
  context.after(() => { passes.findMany = previousPassLookup; });

  const getPage = async (query: string) => {
    const response = await getInvites(new Request(`http://localhost/api/mobile/invites?${query}`, { headers }));
    assert.equal(response.status, 200);
    return response.json();
  };

  const first = await getPage("limit=10&filter=open");
  assert.equal(first.items.length, 10);
  assert.equal(first.totalCount, 21);
  assert.equal(first.nextCursor, "10");
  const second = await getPage(`limit=10&filter=open&after=${first.nextCursor}`);
  assert.equal(second.items[0].id, "11");
  assert.equal(second.items.length, 10);
  assert.equal(second.nextCursor, "20");
});

test("request scrolling uses a cursor and status polling uses a plain list", async (context) => {
  const headers = residentHeaders(context);
  const date = new Date();
  const rows = Array.from({ length: 21 }, (_, index) => ({
    id: String(index + 1), code: `MR-${index + 1}`, category: "Plumbing",
    categories: ["Plumbing"], description: "Test request", status: "Pending",
    priority: "Medium", date, updatedAt: date, approvedAt: null, workOrders: [],
  }));
  const requests = prisma.maintenanceRequest;
  const previousLookup = requests.findMany;
  Object.assign(requests, { findMany: async (query: { where: { unitId: string; id?: { in: string[] } }; take?: number }) => {
    assert.equal(query.where.unitId, "unit");
    const ids = query.where.id?.in;
    const matched = ids ? rows.filter(row => ids.includes(row.id)) : rows;
    return matched.slice(0, query.take ?? matched.length);
  } });
  context.after(() => { requests.findMany = previousLookup; });

  const getPage = async (query: string) => {
    const response = await getRequests(new Request(`http://localhost/api/mobile/requests?group=maintenance&${query}`, { headers }));
    assert.equal(response.status, 200);
    return response.json();
  };

  const first = await getPage("limit=10");
  assert.equal(first.items.length, 10);
  assert.equal(first.totalCount, 21);
  assert.equal(first.nextCursor, "10");
  const next = await getPage(`limit=10&after=${first.nextCursor}`);
  assert.equal(next.items[0].id, "11");
  assert.equal(next.nextCursor, "20");
  const statuses = await getPage("view=status");
  assert.equal(statuses.length, 21);
  assert.equal(statuses[0].status, "Pending");
});
