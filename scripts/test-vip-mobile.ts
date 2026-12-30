import { employeeRoleWhere } from "../src/lib/server/employee-role";
// Run only on a disposable migrated test database, with no background workers.
import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import { issueStaffToken } from "../src/lib/server/mobile-auth";
import * as security from "../src/app/api/mobile/staff/security-data/route";
import * as manager from "../src/app/api/mobile/staff/manager-data/route";
import * as alerts from "../src/app/api/mobile/staff/notifications/route";
import * as images from "../src/app/api/vip-requests/[id]/image/route";
import * as tasks from "../src/app/api/mobile/staff/vip-requests/route";
import { vipPage } from "../src/lib/server/vip-list";
import { createRecord, getRecord, getResource } from "../src/lib/server/crud";

test("independent VIP mobile contract, recipients, read receipts and status", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.match(url.pathname, /^\/vip_check_[a-z0-9_]+$/);
  process.env.NEXTAUTH_SECRET = randomUUID();
  const session = { user: { id: "test", name: "Test", role: "Admin", active: true, permissions: ["maintenance"] } } as any;
  const key = randomUUID();
  const staff = await Promise.all(["Security", "Manager", "Security Guard"].map(async name => {
    const type = await prisma.role.findFirst({ where: { name } }) ??
      await prisma.role.create({ data: { name, code: randomUUID() } });
    return prisma.staff.create({ data: { name, code: randomUUID(), mobilePassword: key, roleId: type.id } });
  }));
  const [guard, mgr, other] = staff;
  const req = (person: typeof guard, body?: object) => new Request("http://localhost/api/test", {
    method: body ? "POST" : "GET", headers: { authorization: "Bearer " + issueStaffToken(person.id, key) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const before = await prisma.maintenanceRequest.count();
  const badPhoto = await security.POST(req(guard, { visitorName: "Invalid", photoBase64: "!" }));
  assert.equal(badPhoto.status, 400);
  const result = await security.POST(req(guard, { visitorName: key, host: "Desk", carNo: "QA45" }));
  assert.equal(result.status, 201);
  const { id, code, status } = await result.json();
  assert.equal(status, "Pending");
  assert.match(code, /^VIP-\d+$/);
  assert.equal((await security.POST(req(other, { visitorName: key }))).status, 403);
  for (const [route, person] of [[security, guard], [manager, mgr]] as const) {
    const data = await (await route.GET(req(person))).json();
    const visit = data.vipVisitors.find((v: any) => v.id === id);
    assert.equal(visit.requestCode, code);
    assert.equal(visit.visitorName, key);
    assert.equal(visit.plateNumber, "QA45");
  }
  const inbox = async (person: typeof guard) => (await (await alerts.GET(req(person))).json()).notifications.find((n: any) => n.requestId === id);
  const first = await inbox(guard);
  assert.equal(first.requestCode, code);
  assert.equal(first.requestStatus, "Pending");
  assert.equal(await inbox(other), undefined);
  await alerts.PATCH(req(guard, { id: first.id }));
  assert.ok((await inbox(guard)).readAt);
  assert.equal((await inbox(mgr)).readAt, null);
  for (const status of ["Picked Up", "Picked Up", "Completed"]) {
    const res = await security.PATCH(req(mgr, { kind: "vip", id, status }));
    assert.equal((await res.json()).status, status);
  }
  const jobs = await prisma.pushDelivery.findMany({ where: { data: { path: ["requestId"], equals: id } } });
  const recipients = await prisma.staff.findMany({ where: { status: "Active", ...employeeRoleWhere({ in: ["Manager", "Security"], mode: "insensitive" }) } });
  for (const type of ["VIP_ARRIVAL", "VIP_IN_PROGRESS", "VIP_COMPLETED"]) {
    assert.deepEqual(jobs.filter(j => (j.data as any).type === type).map(j => j.staffId).sort(), recipients.map(p => p.id).sort());
  }
  assert.equal(jobs.length, recipients.length * 3);
  assert.equal((await inbox(guard)).requestStatus, "Completed");
  assert.equal((await vipPage(session, new URLSearchParams({ q: key }))).rows[0].id, id);
  const def = getResource("maintenance-requests");
  assert.equal((await getRecord(def, id, session)).code, code);
  const cancelled = await security.POST(req(guard, { visitorName: "Cancel" }));
  const cancelId = (await cancelled.json()).id;
  await Promise.all([guard, mgr].map(person => security.PATCH(req(person, { kind: "vip", id: cancelId, status: "Cancelled" }))));
  assert.equal(await prisma.notification.count({ where: { vipId: cancelId, staffId: mgr.id, type: "VIP_CANCELLED" } }), 1);
  const manual = await createRecord(def, { category: "VIP-Visitor", description: "VIP: Test" }, session);
  const task = await prisma.workOrder.create({ data: { code: randomUUID(), vipId: manual.id, category: "VIP-Visitor", location: "Condo", task: "VIP visitor", staffId: guard.id } });
  const list = await (await tasks.GET(req(guard))).json();
  assert.equal(list.find((t: any) => t.id === task.id).requestId, manual.id);
  for (const status of ["In Progress", "Done"]) {
    const res = await tasks.PATCH(req(guard, { id: task.id, status }));
    assert.equal(res.status, 200);
  }
  assert.equal((await prisma.vipVisitor.findUniqueOrThrow({ where: { id: manual.id } })).status, "Completed");
  const parkingRole = await prisma.role.upsert({
    where: { name: "Parking" }, create: { name: "Parking", code: randomUUID() }, update: { status: "Active" },
  });
  const [driver, peer] = await Promise.all(["A", "B"].map(name => prisma.staff.create({
    data: { name, code: randomUUID(), roleId: parkingRole.id, mobilePassword: key },
  })));
  const originalVisits = await prisma.vipVisitor.count();
  for (const [folder, amount] of [["Allowlist", 2000], ["VIP", 0]] as const) {
    const arrival = await prisma.parkingArrival.create({ data: {
      code: randomUUID(), plateNumber: "QA123", arrivedAt: new Date(), path: "/lpr/" + folder + "/" + key + ".jpg",
      imageBase64: "/9j/2Q==",
    } });
    const job = await prisma.workOrder.create({ data: {
      code: randomUUID(), parkingId: arrival.id, category: "Parking", task: "Parking: QA123",
      location: "Parking", staffId: driver.id, assignees: { create: [{ staffId: driver.id }, { staffId: peer.id }] },
    } });
    const parkingList = await (await tasks.GET(req(driver))).json();
    assert.equal(parkingList.find((item: any) => item.id === job.id).requestId, arrival.id);
    assert.ok(!(await (await tasks.GET(req(mgr))).json()).some((item: any) => item.id === job.id));
    assert.equal((await images.GET(req(driver), { params: Promise.resolve({ id: arrival.id }) })).status, 200);
    assert.equal((await images.GET(req(guard), { params: Promise.resolve({ id: arrival.id }) })).status, 404);
    const finish = { id: job.id, status: "Done" };
    assert.equal((await tasks.PATCH(req(mgr, finish))).status, 404);
    assert.equal((await tasks.PATCH(req(driver, { ...finish, status: "In Progress" }))).status, 400);
    const replies = await Promise.all([driver, peer].map(async person => {
      const response = await tasks.PATCH(req(person, finish));
      assert.equal(response.status, 200);
      return response.json();
    }));
    assert.ok(replies[0].parkingBillId);
    assert.equal(replies[0].parkingBillId, replies[1].parkingBillId);
    assert.equal(replies[0].parkingStatus, "Done");
    assert.equal(replies[0].parkingAmount, amount);
    const bills = await prisma.parkingFee.findMany({ where: { workOrderId: job.id } });
    assert.equal(bills.length, 1);
    assert.equal(bills[0].type, "Parking Task");
    assert.equal(bills[0].status, "Paid");
    assert.equal(bills[0].plateNumber, "QA123");
    const recipient = bills[0].recordedBy === driver.name ? peer : driver;
    const notification = (await (await alerts.GET(req(recipient))).json()).notifications.find((n: any) => n.requestId === arrival.id);
    assert.equal(notification.requestStatus, "Completed");
    assert.equal(notification.requestCode, arrival.code);
    assert.equal(await prisma.notification.count({ where: { parkingId: arrival.id } }), 1);
    assert.equal(await prisma.pushDelivery.count({ where: { staffId: recipient.id, data: { path: ["requestId"], equals: arrival.id } } }), 1);
  }
  assert.equal(await prisma.vipVisitor.count(), originalVisits);
  assert.equal(await prisma.maintenanceRequest.count(), before);
}).finally(() => prisma.$disconnect());
