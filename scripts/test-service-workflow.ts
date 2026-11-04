import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareRequest, afterRequestWrite, prepareTask, afterTaskWrite, updateStaffTask, syncRequestStatus, serializeTask } from "../src/lib/server/service-workflow";
import { maintenanceResources } from "../src/lib/server/resources/maintenance";

// Transaction double: tests the domain transitions; SQL locking is checked separately.
function fixture() {
  const request: any = { id: "req-1", code: "REQ-1", category: "Laundry", categories: ["Laundry", "Electrical"], description: "Wash clothes and repair light", unitId: "unit-1", priority: "Medium", status: "Pending", approvedAt: null };
  const tasks: any[] = [];
  const notices: any[] = [];
  const technicianUpdates: any[] = [];
  let sequence = 0;
  const matches = (row: any, where: any) => Object.entries(where ?? {}).every(([key, val]: any) => val?.in ? val.in.includes(row[key]) : row[key] === val);
  const tx: any = {
    $queryRaw: async () => [{ id: request.id }],
    maintenanceRequest: {
      findUnique: async ({ where }: any) => where.id === request.id ? { ...request } : null,
      update: async ({ data }: any) => Object.assign(request, data),
    },
    workOrder: {
      findUnique: async ({ where }: any) => tasks.find(r => r.id === where.id) ?? null,
      findFirst: async ({ where }: any) => tasks.find(r => matches(r, where)) ?? null,
      findMany: async ({ where }: any) => tasks.filter(r => matches(r, where)),
      count: async ({ where }: any) => tasks.filter(r => matches(r, where)).length,
      create: async ({ data }: any) => { const row = { id: `task-${++sequence}`, createdAt: new Date(), staffId: null, technicianId: null, department: null, followUpOfId: null, complaintReason: null, ...data }; tasks.push(row); return row; },
      update: async ({ where, data }: any) => Object.assign(tasks.find(r => r.id === where.id), data),
    },
    unit: { findUnique: async () => ({ unitNumber: "A-101" }) },
    staff: { findUnique: async ({ where }: any) => where.id === "inactive" ? { status: "Inactive" } : { id: where.id, status: "Active" } },
    technician: { findUnique: async ({ where }: any) => ({ status: where.id === "off-duty" ? "Off Duty" : "Available" }), updateMany: async (input: any) => { technicianUpdates.push(input); return { count: 1 }; } },
    counter: { upsert: async () => ({ value: ++sequence }) },
    notification: { create: async ({ data }: any) => notices.push(data) },
  };
  const approve = async () => {
    const before = { ...request };
    Object.assign(request, await prepareRequest({ approve: true }, tx, before));
    await afterRequestWrite(tx, request, before);
  };
  const update = async (task: any, data: any) => {
    const before = { ...task };
    const result = await prepareTask(data, tx, before);
    Object.assign(task, result);
    await afterTaskWrite(tx, task, before);
  };
  return { tx, request, tasks, notices, technicianUpdates, approve, update };
}

test("staff and technician can be assigned together on new and existing tasks", async () => {
  const f = fixture(); await f.approve();
  const data = await prepareTask({ requestId: f.request.id, task: "Repair", category: "Electrical", location: "A-101", status: "Pending", staffId: "employee", technicianId: "technician" }, f.tx);
  const created = await f.tx.workOrder.create({ data });
  await afterTaskWrite(f.tx, created, null);
  await f.update(f.tasks[0], { staffId: "manager", technicianId: "technician" });
  assert.equal(created.staffId, "employee"); assert.equal(created.technicianId, "technician");
  assert.equal(f.tasks[0].staffId, "manager"); assert.equal(f.tasks[0].technicianId, "technician");
  assert.deepEqual(f.notices.map(n => n.staffId), ["employee", "manager"]);
  assert.equal(f.technicianUpdates.at(-1).data.status, "On Job");
});

test("either empty assignee can be filled without replacing the existing person", async () => {
  for (const first of ["staffId", "technicianId"] as const) {
    const f = fixture(); await f.approve();
    const second = first === "staffId" ? "technicianId" : "staffId";
    await f.update(f.tasks[0], { [first]: first });
    await f.update(f.tasks[0], { [second]: second });
    assert.equal(f.tasks[0].staffId, "staffId"); assert.equal(f.tasks[0].technicianId, "technicianId");
    assert.equal(f.notices.length, 1);
    for (const field of [first, second]) {
      await assert.rejects(() => f.update(f.tasks[0], { [field]: "replacement" }), /follow-up/);
      await assert.rejects(() => f.update(f.tasks[0], { [field]: null }), /follow-up/);
    }
    await updateStaffTask(f.tx, "staffId", f.tasks[0].id, "Completed");
    assert.equal(f.tasks[0].status, "Completed");
    assert.equal(f.technicianUpdates.at(-1).data.status, "Available");
  }
});

test("combined assignments still validate both people and protect closed tasks", async () => {
  const f = fixture(); await f.approve();
  await assert.rejects(() => f.update(f.tasks[0], { staffId: "inactive", technicianId: "technician" }), /active employee/);
  await assert.rejects(() => f.update(f.tasks[0], { staffId: "employee", technicianId: "off-duty" }), /available technician/);
  await f.update(f.tasks[0], { technicianId: "technician" });
  await f.update(f.tasks[0], { status: "Completed" });
  await assert.rejects(() => f.update(f.tasks[0], { staffId: "employee" }), /closed/);
});

test("task and request responses show both staff and technician names", () => {
  const row: any = { id: "task", code: "WO-1", task: "Repair", staffId: "staff", technicianId: "tech", staff: { name: "Employee" }, technician: { name: "Technician" }, date: new Date(), createdAt: new Date() };
  const task = serializeTask(row);
  assert.equal(task.assignedStaff, "Employee"); assert.equal(task.technician, "Technician");
  assert.equal(task.assignedTo, "Employee / Technician");
  const request = maintenanceResources["maintenance-requests"].serialize!({ code: "REQ-1", workOrders: [row], categories: ["Electrical"], createdAt: new Date() }, {} as any);
  assert.equal(request.assignedStaff, "Employee / Technician");
  assert.ok(request.history[1].description.includes("Employee / Technician"));
  assert.equal(serializeTask({ ...row, staff: null }).assignedTo, "Technician");
  assert.equal(serializeTask({ ...row, technician: null }).assignedTo, "Employee");
  assert.equal(serializeTask({ ...row, staff: null, technician: null, department: "Engineering" }).assignedTo, "Engineering");
});

test("approval creates one pending task per service, even on duplicate approval", async () => {
  const f = fixture(); await f.approve(); await f.approve();
  assert.ok(f.request.approvedAt);
  assert.equal(f.request.status, "Pending");
  assert.deepEqual(f.tasks.map(t => [t.category, t.status, t.staffId]), [["Laundry", "Pending", null], ["Electrical", "Pending", null]]);
  await afterRequestWrite(f.tx, f.request, { approvedAt: null });
  assert.equal(f.tasks.length, 2, "stale concurrent pre-read cannot create duplicate tasks");
});

test("one request has different people and departments; one completion does not close it", async () => {
  const f = fixture(); await f.approve();
  await f.update(f.tasks[0], { staffId: "employee", department: "Housekeeping" });
  await f.update(f.tasks[1], { staffId: "manager", department: "Engineering" });
  assert.equal(f.notices.length, 2);
  await f.update(f.tasks[0], { status: "In Progress" });
  await f.update(f.tasks[0], { status: "Completed" });
  assert.equal(f.request.status, "In Progress");
  assert.equal(f.tasks[1].status, "Pending");
  await f.update(f.tasks[1], { status: "In Progress" });
  await f.update(f.tasks[1], { status: "Completed" });
  assert.equal(f.request.status, "Completed");
});

test("complaint reopens completed request and retains completed assignment", async () => {
  const f = fixture(); await f.approve();
  for (const task of f.tasks) { await f.update(task, { staffId: "employee" }); await f.update(task, { status: "Completed" }); }
  const original = { ...f.tasks[0] };
  const data = await prepareTask({ requestId: f.request.id, task: "Wash again", category: "Laundry", location: "A-101", status: "Pending", staffId: "manager", followUpOfId: original.id, complaintReason: "Clothes still stained" }, f.tx);
  const followUp = await f.tx.workOrder.create({ data }); await afterTaskWrite(f.tx, followUp, null);
  assert.equal(f.tasks.length, 3);
  assert.deepEqual(f.tasks[0], original);
  assert.equal(f.request.status, "In Progress");
  assert.equal(followUp.followUpOfId, original.id);
  await f.update(followUp, { status: "Completed" });
  assert.equal(f.request.status, "Completed");
});

test("reassigning unfinished work supersedes the old task without overwriting its owner", async () => {
  const f = fixture(); await f.approve(); await f.update(f.tasks[0], { staffId: "employee" });
  const data = await prepareTask({ requestId: f.request.id, task: "Reassigned laundry", category: "Laundry", location: "A-101", status: "Pending", staffId: "manager", followUpOfId: f.tasks[0].id, complaintReason: "Employee unavailable" }, f.tx);
  const next = await f.tx.workOrder.create({ data }); await afterTaskWrite(f.tx, next, null);
  assert.equal(f.tasks[0].staffId, "employee"); assert.equal(f.tasks[0].status, "Cancelled");
  assert.equal(next.staffId, "manager");
});

test("unapproved requests, missing assignees, inactive staff and cross-request follow-ups are rejected", async () => {
  const f = fixture();
  await assert.rejects(() => prepareTask({ requestId: f.request.id, status: "Pending" }, f.tx), /Approve/);
  await f.approve();
  await assert.rejects(() => f.update(f.tasks[0], { status: "In Progress" }), /Assign a person/);
  await assert.rejects(() => f.update(f.tasks[0], { staffId: "inactive" }), /active employee/);
  await assert.rejects(() => prepareTask({ requestId: f.request.id, status: "Pending", followUpOfId: "other-request-task", complaintReason: "Complaint" }, f.tx), /same request/);
  await assert.rejects(() => prepareTask({ requestId: f.request.id, status: "Pending", followUpOfId: f.tasks[0].id }, f.tx), /reason/);
});

test("request cannot bypass task lifecycle; original assignment and closed tasks are immutable", async () => {
  const f = fixture();
  await assert.rejects(() => prepareRequest({ status: "Completed" }, f.tx, f.request), /status follows/);
  await f.approve(); await f.update(f.tasks[0], { staffId: "employee" });
  await assert.rejects(() => f.update(f.tasks[0], { staffId: "manager" }), /follow-up/);
  await f.update(f.tasks[0], { status: "Completed" });
  await assert.rejects(() => f.update(f.tasks[0], { status: "Pending" }), /closed/);
  await assert.rejects(() => prepareRequest({ categories: ["Other"] }, f.tx, f.request), /fixed after approval/);
});

test("staff status updates are restricted to their own task and do not complete siblings", async () => {
  const f = fixture(); await f.approve(); await f.update(f.tasks[0], { staffId: "employee" });
  await assert.rejects(() => updateStaffTask(f.tx, "other", f.tasks[0].id, "Completed"), /not found/);
  await updateStaffTask(f.tx, "employee", f.tasks[0].id, "Completed");
  assert.equal(f.tasks[1].status, "Pending"); assert.equal(f.request.status, "In Progress");
});

test("all cancelled tasks leave a request pending instead of falsely completed", async () => {
  const f = fixture(); await f.approve();
  for (const t of f.tasks) t.status = "Cancelled";
  await syncRequestStatus(f.tx, f.request.id);
  assert.equal(f.request.status, "Pending");
});

test("schemas reject arbitrary statuses and prevent caller-controlled approval timestamps", () => {
  assert.equal(maintenanceResources["work-orders"].schema.partial().safeParse({ status: "Done" }).success, false);
  const input = maintenanceResources["maintenance-requests"].schema.partial().parse({ approvedAt: "2020-01-01", staffId: "employee", approve: true });
  assert.deepEqual(input, { approve: true });
  assert.deepEqual(maintenanceResources["work-orders"].deleteRoles, []);
});
