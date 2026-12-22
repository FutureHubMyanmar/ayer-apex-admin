import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareRequest, afterRequestWrite, prepareTask, afterTaskWrite as writeTask, updateStaffTask as updateTask, syncRequestStatus, serializeTask, residentReworkTitle, saveReworkStartNotification, REWORK_STARTED_NOTIFICATION } from "../src/lib/server/service-workflow";
import { maintenanceResources } from "../src/lib/server/resources/maintenance";

// Keep unit tests independent of the database and real push delivery.
const push = async () => true;
const afterTaskWrite = (...args: Parameters<typeof writeTask>) => writeTask(args[0], args[1], args[2], push);
const updateStaffTask = (...args: Parameters<typeof updateTask>) => updateTask(args[0], args[1], args[2], args[3], push);

// Transaction double: tests the domain transitions; SQL locking is checked separately.
function fixture() {
  const request: any = { id: "req-1", code: "REQ-1", category: "Laundry", categories: ["Laundry", "Electrical"], description: "Wash clothes and repair light", unitId: "unit-1", priority: "Medium", status: "Pending", approvedAt: null };
  const tasks: any[] = [];
  const notices: any[] = [];
  const technicianUpdates: any[] = [];
  const technicianAccounts = new Map<string, string>();
  let sequence = 0;
  const matches = (row: any, where: any): boolean => Object.entries(where ?? {}).every(([key, val]: any) => {
    if (key === "OR") return val.some((clause: any) => matches(row, clause));
    if (key === "assignees") return row.assignees.some((assignee: any) => matches(assignee, val.some));
    if (key === "technician") return technicianAccounts.get(row.technicianId) === val.mobileStaffId;
    return val?.in ? val.in.includes(row[key]) : row[key] === val;
  });
  const applyData = (row: any, { assignees, ...data }: any) => {
    Object.assign(row, data);
    if (assignees?.createMany) row.assignees = [...row.assignees, ...assignees.createMany.data];
    return row;
  };
  const tx: any = {
    pushDelivery: { create: async (input: any) => input },
    $queryRaw: async (sql: TemplateStringsArray) => sql.join("").includes("next_counter") ? [{ value: ++sequence }] : [{ id: request.id }],
    $executeRaw: async (_sql: TemplateStringsArray, taskId: string, event: string, staffId?: string) => {
      const task = tasks.find(t => t.id === taskId);
      notices.push({ staffId: staffId ?? task.staffId, type: event });
      return 1;
    },
    vipVisitor: { findUnique: async () => null },
    maintenanceRequest: {
      findUnique: async ({ where }: any) => where.id === request.id ? { ...request } : null,
      update: async ({ data }: any) => Object.assign(request, data),
    },
    workOrder: {
      findUnique: async ({ where }: any) => tasks.find(r => r.id === where.id) ?? null,
      findFirst: async ({ where }: any) => {
        const row = tasks.find(r => matches(r, where));
        return row ? { ...row } : null;
      },
      findMany: async ({ where }: any) => tasks.filter(r => matches(r, where)),
      count: async ({ where }: any) => tasks.filter(r => matches(r, where)).length,
      create: async ({ data }: any) => { const row = { id: `task-${++sequence}`, createdAt: new Date(), assignees: [], staffId: null, technicianId: null, department: null, followUpOfId: null, complaintReason: null }; tasks.push(row); return applyData(row, data); },
      update: async ({ where, data }: any) => applyData(tasks.find(r => r.id === where.id), data),
    },
    workOrderAssignee: { findMany: async ({ where }: any) => tasks.find(r => r.id === where.workOrderId)?.assignees ?? [] },
    resident: { findMany: async () => [] },
    unit: { findUnique: async () => ({ unitNumber: "A-101" }) },
    staff: { findMany: async ({ where }: any) => (where.id?.in ?? []).filter((id: string) => id !== "inactive").map((id: string) => ({ id, department: id === "manager" ? "Engineering" : "Housekeeping" })) },
    technician: {
      findUnique: async ({ where }: any) => ({ status: where.id === "off-duty" ? "Off Duty" : "Available" }),
      findMany: async ({ where }: any) => where.id.in.filter((id: string) => technicianAccounts.has(id))
        .map((id: string) => ({ id, mobileStaffId: technicianAccounts.get(id) })),
      updateMany: async (input: any) => { technicianUpdates.push(input); return { count: 1 }; },
    },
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
    applyData(task, result);
    await afterTaskWrite(tx, task, before);
  };
  return { tx, request, tasks, notices, technicianUpdates, technicianAccounts, approve, update };
}

test("VIP completion by A enqueues exactly one push and inbox entry each for B and C", async () => {
  const f = fixture();
  const visit = { id: "vip-1", code: "VIP-001", status: "Pending", description: "VIP: Test", workOrders: f.tasks };
  f.tx.vipVisitor = {
    findUniqueOrThrow: async () => ({ ...visit }),
    update: async ({ data }: any) => Object.assign(visit, data),
  };
  f.tx.user = { findMany: async () => [] };
  f.tx.staff.findMany = async () => ["A", "B", "C"].map(id => ({ id }));
  f.tx.notification.findFirst = async () => null;
  const task = await f.tx.workOrder.create({ data: {
    vipId: visit.id, requestId: null, category: "VIP-Visitor", status: "Pending",
    staffId: "A", assignees: { createMany: { data: [{ staffId: "B" }, { staffId: "C" }] } },
  } });
  const recipients: string[] = [];
  f.tx.pushDelivery.create = async ({ data }: any) => {
    assert.equal(data.data.type, "VIP_TASK_COMPLETED");
    recipients.push(data.staffId);
  };
  await updateStaffTask(f.tx, "A", task.id, "Completed");
  await assert.rejects(() => updateStaffTask(f.tx, "A", task.id, "Completed"), /closed/);
  assert.equal(visit.status, "Completed");
  assert.equal(f.request.status, "Pending");
  assert.deepEqual(recipients.sort(), ["B", "C"]);
  assert.deepEqual(f.notices.filter(n => n.type === "VIP_TASK_COMPLETED").map(n => n.staffId).sort(), ["B", "C"]);
});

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

test("a technician-only assignment reaches the linked mobile account exactly once", async () => {
  const f = fixture();
  await f.approve();
  f.technicianAccounts.set("technician", "linked-staff");
  const deliveries: any[] = [];
  f.tx.pushDelivery.create = async ({ data }: any) => deliveries.push(data);
  const task = f.tasks[0];
  await f.update(task, { technicianId: "technician" });
  await f.update(task, { technicianId: "technician", staffIds: ["linked-staff"] });
  assert.deepEqual(f.notices.map(n => [n.staffId, n.type]), [["linked-staff", "REQUEST_ASSIGNED"]]);
  assert.deepEqual(deliveries.map(n => [n.staffId, n.data.taskId, n.data.technicianId]),
    [["linked-staff", task.id, "technician"]]);
});

test("only the linked mobile account can update a technician-only task", async () => {
  const f = fixture();
  await f.approve();
  f.technicianAccounts.set("technician", "linked-staff");
  const task = f.tasks[0];
  await f.update(task, { technicianId: "technician" });
  await assert.rejects(() => updateStaffTask(f.tx, "other-staff", task.id, "In Progress"), /not found/);
  await updateStaffTask(f.tx, "linked-staff", task.id, "In Progress");
  assert.equal(task.status, "In Progress");
});

test("a technician can only link an available mobile staff account", async () => {
  const prepareTechnician = maintenanceResources.technicians.toData!;
  const tx: any = { staff: { findFirst: async ({ where }: any) => {
    assert.equal(where.status, "Active");
    assert.deepEqual(where.mobilePassword, { not: null });
    if (where.id === "missing") return null;
    return { mobileTechnician: where.id === "already-linked" ? { id: "other-technician" } : null };
  } } };
  await assert.rejects(async () => prepareTechnician({ mobileStaffId: "missing" }, tx), /active staff account/);
  await assert.rejects(async () => prepareTechnician({ mobileStaffId: "already-linked" }, tx), /already linked/);
  assert.deepEqual(await prepareTechnician({ mobileStaffId: "valid" }, tx), { mobileStaffId: "valid" });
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

test("a task accepts several active staff from its department and notifies each once", async () => {
  const f = fixture(); await f.approve();
  const task = f.tasks[0];
  await assert.rejects(() => f.update(task, { department: "Housekeeping", staffIds: ["employee", "manager"] }), /selected department/);
  await f.update(task, { department: "Housekeeping", staffIds: ["employee", "helper", "helper"] });
  assert.equal(task.staffId, "employee");
  assert.deepEqual(serializeTask(task).staffIds, ["employee", "helper"]);
  await f.update(task, { department: "Housekeeping", staffIds: ["employee", "helper"] });
  assert.deepEqual(f.notices.map(n => n.staffId), ["employee", "helper"]);
  await assert.rejects(() => f.update(task, { staffIds: ["employee"] }), /follow-up/);
  await updateStaffTask(f.tx, "helper", task.id, "In Progress");
  assert.equal(task.status, "In Progress");
  assert.deepEqual(f.notices.filter(n => n.type === "TASK_ACTIVE").map(n => n.staffId), ["employee", "helper"]);
  await assert.rejects(() => updateStaffTask(f.tx, "other", task.id, "Completed"), /not found/);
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

test("resident rework stays pending after assignment and records one start notification per task", async () => {
  const f = fixture();
  await f.approve();
  for (const task of f.tasks) {
    await f.update(task, { staffId: "employee" });
    await f.update(task, { status: "Completed" });
  }
  const original = { ...f.tasks[0] };
  f.request.status = "Rework Requested";
  const followUp = await f.tx.workOrder.create({ data: {
    requestId: f.request.id, followUpOfId: original.id, category: original.category,
    task: residentReworkTitle(original.code, "Stain remains"),
    complaintReason: "Stain remains", status: "Pending",
  } });
  await syncRequestStatus(f.tx, f.request.id);
  assert.equal(f.request.status, "Rework Requested");
  await f.update(followUp, { staffId: "manager" });
  assert.equal(f.request.status, "Pending");
  assert.equal(followUp.status, "Pending");
  await updateStaffTask(f.tx, "manager", followUp.id, "In Progress");
  assert.equal(f.request.status, "In Progress");
  assert.deepEqual(f.tasks[0], original);

  f.tx.notification.createMany = async ({ data, skipDuplicates }: any) => {
    assert.equal(skipDuplicates, true);
    if (f.notices.some(notice => notice.id === data.id)) return { count: 0 };
    f.notices.push(data);
    return { count: 1 };
  };
  const saveStart = () => saveReworkStartNotification(f.tx, followUp.id, f.request.id, f.request.code);
  const first = await saveStart();
  assert.equal(first?.id, `rework-start-${followUp.id}`);
  assert.equal(first?.title, "Rework has started");
  assert.equal(await saveStart(), null);
  assert.equal(f.notices.filter(notice => notice.type === REWORK_STARTED_NOTIFICATION).length, 1);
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

test("VIP Location follows the latest visible task location", () => {
  const serialize = maintenanceResources["maintenance-requests"].serialize!;
  const destination = (...locations: string[]) => serialize({
    category: "VIP-Visitor", createdAt: new Date(),
    workOrders: locations.map(location => ({ location, createdAt: new Date() })),
  }, { symbol: "$", position: "before" }).destination;
  assert.equal(destination("Condo"), "Condo");
  assert.equal(destination("Condo", "Lobby"), "Lobby");
  assert.equal(destination(), null);
  assert.equal(destination("  "), null);
});

test("VIP visitor name uses the first filename prefix before the identity fallback", () => {
  const serialize = maintenanceResources["maintenance-requests"].serialize!;
  const name = (vipIdentity: { displayName: string } | null, fileName?: string) => serialize({
    category: "VIP-Visitor", createdAt: new Date(), vipIdentity, visitorImage: { fileName },
  }, { symbol: "$", position: "before" }).visitorName;
  assert.equal(name({ displayName: " May Aye " }), "May Aye");
  assert.equal(name({ displayName: " " }), null);
  assert.equal(name(null), null);
  assert.equal(name(null, "ZNK_Samsung_alert_20261215_180947.jpg"), "ZNK");
  assert.equal(name({ displayName: "Other" }, " May Aye _CH1_snap.png"), "May Aye");
  assert.equal(name(null, "1A-2345_gate.jpg"), "1A-2345");
  assert.equal(name(null, "photo.jpg"), null);
  assert.equal(name(null, "_photo.jpg"), null);
});
