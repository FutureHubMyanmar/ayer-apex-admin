import assert from "node:assert/strict";
import { test } from "node:test";
import type { Session } from "next-auth";
import { canReadServices, canManageServices } from "../src/lib/service-permissions";
import { assertCan } from "../src/lib/server/crud";
import { maintenanceResources } from "../src/lib/server/resources/maintenance";
import { staffResources } from "../src/lib/server/resources/staff";

const session = (role: string, permissions = ["maintenance"], active = true): Session => ({ user: { id: "user-1", role, permissions, active }, expires: "2099-01-01" });
const request = maintenanceResources["maintenance-requests"];
const task = maintenanceResources["work-orders"];

test("service reads and writes require current maintenance permission, including admins", () => {
  for (const role of ["Super Admin", "Admin", "Manager", "Staff", "Custom"]) {
    for (const def of [request, task, maintenanceResources.technicians, maintenanceResources.complaints, maintenanceResources["preventive-tasks"]]) {
      for (const op of ["read", "write", "delete"] as const) {
        assert.throws(() => assertCan(def, session(role, []), op), /permission/);
        assert.throws(() => assertCan(def, session(role, ["maintenance"], false), op), /permission/);
      }
    }
    assert.equal(canReadServices(session(role, [])), false);
    assert.equal(canManageServices(session(role, [], false)), false);
  }
  assert.equal(canReadServices(null), false);
});

test("only permitted management roles can approve, assign and reassign", () => {
  for (const role of ["Super Admin", "Admin", "Manager"]) {
    assert.equal(canManageServices(session(role)), true);
    for (const def of [request, task]) assert.doesNotThrow(() => assertCan(def, session(role), "write"));
  }
  for (const role of ["Staff", "Custom", "", "Resident"]) {
    assert.equal(canManageServices(session(role)), false);
    for (const def of [request, task]) assert.throws(() => assertCan(def, session(role), "write"), /permission/);
  }
});

test("staff and custom roles only read requests/tasks assigned to their active profile", () => {
  for (const role of ["Staff", "Custom"]) {
    const current = session(role);
    const profile = { userId: "user-1", status: "Active" };
    const assigned = { OR: [{ staff: profile }, { assignees: { some: { staff: profile } } }, { technician: { mobileStaff: profile } }] };
    assert.deepEqual(task.whereForSession!(current), assigned);
    assert.deepEqual(request.whereForSession!(current), { workOrders: { some: assigned } });
    const include: any = request.includeForSession!(current);
    assert.deepEqual(include.workOrders.where, assigned);
    assert.equal(include.workOrders.include.staff.select.mobilePassword, undefined);
    assert.deepEqual(include.unit.include.residents.select, { name: true, phone: true });
    assert.doesNotThrow(() => assertCan(task, current, "read"));
    for (const def of [maintenanceResources.technicians, maintenanceResources.complaints, maintenanceResources["preventive-tasks"]]) assert.throws(() => assertCan(def, current, "read"), /permission/);
  }
  assert.deepEqual(task.whereForSession!(session("Manager")), {});
});

test("history cannot be deleted, even by a permitted admin", () => {
  for (const role of ["Super Admin", "Admin", "Manager", "Staff"]) {
    for (const def of [request, task]) assert.throws(() => assertCan(def, session(role), "delete"), /permission/);
  }
});

test("staff cannot reset another employee's mobile credentials to take over their tasks", () => {
  for (const role of ["Staff", "Custom", "Manager"]) assert.throws(() => assertCan(staffResources.staff, session(role, ["staff", "maintenance"]), "write"), /permission/);
  assert.doesNotThrow(() => assertCan(staffResources.staff, session("Admin", ["staff"]), "write"));
});
