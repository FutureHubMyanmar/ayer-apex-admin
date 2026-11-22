import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@prisma/client";
import { encode } from "next-auth/jwt";
import { hash } from "bcryptjs";
import { issueStaffToken, issueToken } from "../src/lib/server/mobile-auth";

// Explicit integration check against a local dev server and disposable fixtures.
// Never changes an existing user's credentials, role, requests, or assignments.
loadEnvConfig(process.cwd());
const db = new PrismaClient();
const base = process.env.SERVICE_TEST_URL ?? "http://localhost:3114";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
assert.ok(["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL!).hostname));
const suffix = randomUUID();
const userIds: string[] = [], staffIds: string[] = [], requestIds: string[] = [], roleIds: string[] = [];
const unitIds: string[] = [], residentIds: string[] = [], buildingIds: string[] = [];
let assertions = 0;

async function call(path: string, method = "GET", json?: unknown, cookie?: string, expected = 200, bearer?: string) {
  const response = await fetch(base + path, { method, headers: { ...(json ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, body: json ? JSON.stringify(json) : undefined });
  const text = await response.text();
  assert.equal(response.status, expected, `${method} ${path}: expected ${expected}, got ${response.status}: ${text.slice(0, 300)}`);
  assertions++;
  return text ? JSON.parse(text) : null;
}

async function main() {
  const managerRole = await db.role.findUniqueOrThrow({ where: { name: "Manager" } });
  const staffRole = await db.role.findUniqueOrThrow({ where: { name: "Staff" } });
  assert.ok(Array.isArray(managerRole.permissions) && managerRole.permissions.includes("maintenance"));
  assert.ok(Array.isArray(staffRole.permissions) && staffRole.permissions.includes("maintenance"));
  const deniedRole = await db.role.create({ data: { code: `TEST-SVC-${suffix}`, name: `Test service denied ${suffix}`, permissions: [] } }); roleIds.push(deniedRole.id);
  const password = await hash(randomUUID(), 4);
  async function identity(name: string, roleId: string, staff = false) {
    const user = await db.user.create({ data: { code: `TEST-${name}-${suffix}`, name: `Test ${name}`, email: `service-${name}-${suffix}@example.invalid`, password, roleId } }); userIds.push(user.id);
    const profile = staff ? await db.staff.create({ data: { code: `TEST-${name}-${suffix}`, name: `Test ${name}`, userId: user.id, mobilePassword: password, department: name === "other" ? "Engineering" : "Housekeeping" } }) : null;
    if (profile) staffIds.push(profile.id);
    // All JWTs claim Manager: server must use current DB role, not this stale claim.
    const token = await encode({ token: { id: user.id, role: "Manager", name: user.name }, secret: process.env.NEXTAUTH_SECRET! });
    return { user, profile, cookie: `next-auth.session-token=${token}; __Secure-next-auth.session-token=${token}` };
  }
  const manager = await identity("manager", managerRole.id);
  const employee = await identity("employee", staffRole.id, true);
  const other = await identity("other", staffRole.id, true);
  const helper = await identity("helper", staffRole.id, true);
  const denied = await identity("denied", deniedRole.id);
  const building = await db.building.create({ data: { code: `TEST-${suffix}`, name: "Service test building" } }); buildingIds.push(building.id);
  const unit = await db.unit.create({ data: { code: `TEST-${suffix}`, unitNumber: `TEST-${suffix}`, buildingId: building.id } }); unitIds.push(unit.id);
  const resident = await db.resident.create({ data: { code: `TEST-${suffix}`, name: "Service test resident", unitId: unit.id, appPassword: password } }); residentIds.push(resident.id);
  const residentToken = issueToken(resident.id, password);
  await call("/api/resources/work-orders", "GET", undefined, undefined, 401);
  await call("/api/resources/work-orders", "GET", undefined, denied.cookie, 403);
  await call("/api/service-tasks/options", "GET", undefined, employee.cookie, 403);
  await call("/api/reports/maintenance", "GET", undefined, employee.cookie, 403);
  await call("/api/reports/maintenance", "GET", undefined, denied.cookie, 403);
  await call(`/api/resources/staff/${other.profile!.id}`, "PATCH", { mobilePassword: "new-password" }, employee.cookie, 403);
  const request = await call("/api/mobile/requests", "POST", { group: "laundry", type: "Wash and fold", categories: ["Electrical"], description: `Integration ${suffix}` }, undefined, 201, residentToken); requestIds.push(request.id);
  for (const group of ["laundry", "maintenance"]) {
    const mobile = await call(`/api/mobile/requests?group=${group}`, "GET", undefined, undefined, 200, residentToken);
    assert.ok(mobile.some((r: any) => r.id === request.id && r.type.includes("Laundry") && r.type.includes("Electrical")));
  }
  await call("/api/resources/work-orders", "GET", undefined, undefined, 401, residentToken);
  await call(`/api/resources/maintenance-requests/${request.id}`, "PATCH", { approve: true }, employee.cookie, 403);
  const [, approved] = await Promise.all([
    call(`/api/resources/maintenance-requests/${request.id}`, "PATCH", { approve: true }, manager.cookie),
    call(`/api/resources/maintenance-requests/${request.id}`, "PATCH", { approve: true }, manager.cookie),
  ]);
  assert.equal(approved.status, "Pending"); assert.equal(approved.tasks.length, 2);
  const [laundry, electrical] = approved.tasks;
  await call(`/api/resources/work-orders/${laundry.id}`, "PATCH", { staffId: employee.profile!.id, department: "Housekeeping" }, manager.cookie);
  await call(`/api/resources/work-orders/${electrical.id}`, "PATCH", { staffId: other.profile!.id, department: "Engineering" }, manager.cookie);
  const shared = await call(`/api/resources/work-orders/${laundry.id}`, "PATCH", {
    staffIds: [employee.profile!.id, helper.profile!.id, helper.profile!.id], department: "Housekeeping",
  }, manager.cookie);
  assert.deepEqual(shared.staffIds.sort(), [employee.profile!.id, helper.profile!.id].sort());
  assert.equal(shared.assignedStaffMembers.length, 2);
  await call(`/api/resources/work-orders/${laundry.id}`, "GET", undefined, helper.cookie);
  await call(`/api/resources/work-orders/${electrical.id}`, "GET", undefined, helper.cookie, 404);
  await call(`/api/resources/work-orders/${laundry.id}`, "PATCH", { staffIds: [employee.profile!.id] }, manager.cookie, 400);
  const helperTasks = await call("/api/staff/requests", "GET", undefined, helper.cookie);
  assert.ok(helperTasks.some((row: any) => row.id === laundry.id));
  assert.ok(helperTasks.every((row: any) => row.id !== electrical.id));
  const helperBearer = issueStaffToken(helper.profile!.id, password);
  for (const query of ["", "?date=all"]) {
    const mobileTasks = await call(`/api/mobile/staff/requests${query}`, "GET", undefined, undefined, 200, helperBearer);
    assert.ok(mobileTasks.some((row: any) => row.id === laundry.id && row.assignedStaffMembers.length === 2));
    assert.ok(mobileTasks.every((row: any) => row.id !== electrical.id));
  }
  const helperRequest = await call(`/api/resources/maintenance-requests/${request.id}`, "GET", undefined, helper.cookie);
  assert.equal(helperRequest.tasks.length, 1);
  const helperNotices = await call("/api/mobile/staff/notifications", "GET", undefined, undefined, 200, helperBearer);
  assert.ok(helperNotices.notifications.some((notice: any) => notice.type === "REQUEST_ASSIGNED"));
  const residentRequests = await call("/api/mobile/requests?group=laundry", "GET", undefined, undefined, 200, residentToken);
  assert.ok(residentRequests.find((row: any) => row.id === request.id).tasks.some((task: any) => task.assignedTo?.includes("Test helper")));
  await call("/api/mobile/staff/requests", "PATCH", { id: electrical.id, status: "In Progress" }, undefined, 404, helperBearer);
  await call("/api/mobile/staff/requests", "PATCH", { id: laundry.id, status: "In Progress" }, undefined, 200, helperBearer);
  await call(`/api/resources/work-orders/${electrical.id}`, "GET", undefined, employee.cookie, 404);
  const scene = await call(`/api/buildings/${building.id}/scene`, "GET", undefined, denied.cookie);
  assert.ok(scene.units.every((u: any) => u.maintenance.length === 0));
  const own = await call(`/api/resources/maintenance-requests/${request.id}`, "GET", undefined, employee.cookie);
  assert.equal(own.tasks.length, 1); assert.equal(own._raw.workOrders.length, 1);
  assert.ok(!JSON.stringify(own).includes(password));
  await call(`/api/resources/work-orders/${laundry.id}`, "PATCH", { status: "Completed" }, employee.cookie, 403);
  await call("/api/staff/requests", "PATCH", { id: electrical.id, status: "Completed" }, employee.cookie, 404);
  await call("/api/staff/requests", "PATCH", { id: laundry.id, status: "Completed" }, employee.cookie);
  const half = await call(`/api/resources/maintenance-requests/${request.id}`, "GET", undefined, manager.cookie);
  assert.equal(half.status, "In Progress");
  await call("/api/staff/requests", "PATCH", { id: electrical.id, status: "Completed" }, other.cookie);
  const done = await call(`/api/resources/maintenance-requests/${request.id}`, "GET", undefined, manager.cookie);
  assert.equal(done.status, "Completed");
  const followUp = await call("/api/resources/work-orders", "POST", { requestId: request.id, task: "Complaint: wash again", category: "Laundry", location: "Test unit", staffId: other.profile!.id, followUpOfId: laundry.id, complaintReason: "Stain remains" }, manager.cookie, 201);
  assert.equal(followUp.status, "Pending");
  const reopened = await call(`/api/resources/maintenance-requests/${request.id}`, "GET", undefined, manager.cookie);
  assert.equal(reopened.status, "In Progress"); assert.equal(reopened.tasks.length, 3);
  const added = await call("/api/resources/work-orders", "POST", {
    requestId: request.id, task: "Additional service from request details", location: "Test unit", category: "Laundry",
    department: "Housekeeping", staffIds: [employee.profile!.id, helper.profile!.id],
  }, manager.cookie, 201);
  assert.equal(added.requestId, request.id);
  assert.equal(added.staffIds.length, 2);
  await call(`/api/resources/work-orders/${laundry.id}`, "DELETE", undefined, manager.cookie, 403);
  const bearer = issueStaffToken(employee.profile!.id, password);
  await call("/api/mobile/staff/requests", "GET", undefined, undefined, 200, bearer);
  await call("/api/mobile/staff/requests", "PATCH", { id: followUp.id, status: "Completed" }, undefined, 404, bearer);
  // Permission revocation takes effect using the same cookie and mobile token.
  await db.user.update({ where: { id: employee.user.id }, data: { roleId: deniedRole.id } });
  await call("/api/resources/work-orders", "GET", undefined, employee.cookie, 403);
  await call("/api/staff/requests", "GET", undefined, employee.cookie, 403);
  await call("/api/mobile/staff/requests", "GET", undefined, undefined, 403, bearer);
  await call("/api/mobile/staff/notifications", "GET", undefined, undefined, 403, bearer);
  await call("/api/mobile/staff/notifications", "PATCH", {}, undefined, 403, bearer);
  await call("/api/notifications", "GET", undefined, employee.cookie, 403);
  await db.user.update({ where: { id: manager.user.id }, data: { status: "Inactive" } });
  await call("/api/resources/work-orders", "GET", undefined, manager.cookie, 401);
  const login = await fetch(base + "/login", { headers: { Cookie: manager.cookie }, redirect: "manual" });
  assert.equal(login.status, 200, "disabled sessions must reach login without a dashboard redirect loop"); assertions++;
  console.log(`Service API integration passed: ${assertions} HTTP checks, real PostgreSQL, isolated fixtures.`);
}

main().finally(async () => {
  await db.$transaction(async tx => {
    await tx.notification.deleteMany({ where: { OR: [{ staffId: { in: staffIds } }, { requestId: { in: requestIds } }] } });
    await tx.workOrder.updateMany({ where: { requestId: { in: requestIds } }, data: { followUpOfId: null } });
    await tx.workOrder.deleteMany({ where: { requestId: { in: requestIds } } });
    await tx.maintenanceRequest.deleteMany({ where: { id: { in: requestIds } } });
    await tx.staff.deleteMany({ where: { id: { in: staffIds } } });
    await tx.resident.deleteMany({ where: { id: { in: residentIds } } });
    await tx.unit.deleteMany({ where: { id: { in: unitIds } } });
    await tx.building.deleteMany({ where: { id: { in: buildingIds } } });
    await tx.user.deleteMany({ where: { id: { in: userIds } } });
    await tx.role.deleteMany({ where: { id: { in: roleIds } } });
  });
  await db.$disconnect();
}).catch(error => { console.error(error); process.exitCode = 1; });
