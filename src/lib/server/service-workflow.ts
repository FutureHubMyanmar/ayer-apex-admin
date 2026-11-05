import type { Row, Tx } from "./resources/types";
import { HttpError } from "./session";
import { nextCode } from "./codes";
import { d, dt } from "./format";
import { sendPushToStaff } from "./push-notification";

// All changes to a request and its tasks serialize on the parent request row.
async function lockRequest(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "MaintenanceRequest" WHERE "id" = ${id} FOR UPDATE`;
  const request = await tx.maintenanceRequest.findUnique({ where: { id } });
  if (!request) throw new HttpError(404, "Request not found");
  return request;
}

export async function prepareRequest(input: Row, tx: Tx, existing?: Row) {
  const { approve, ...data } = input;
  const before = existing ? await lockRequest(tx, existing.id) : null;
  if (before?.approvedAt && (data.category !== undefined || data.categories !== undefined)) {
    const categories = data.categories?.length ? data.categories : [data.category ?? before.category];
    if (JSON.stringify(categories) !== JSON.stringify(before.categories)) {
      throw new HttpError(400, "Service types are fixed after approval. Add another task for additional work.");
    }
  }
  if (data.categories !== undefined) {
    data.categories = [...new Set(data.categories.length ? data.categories : [data.category ?? before?.category])];
    data.category = data.categories[0];
  }
  if (approve) {
    if (!before || before.status === "Cancelled") throw new HttpError(400, "Only an existing active request can be approved");
    if (!before.approvedAt) {
      data.approvedAt = new Date();
      data.status = "Pending";
    }
  }
  if (data.status && data.status !== (before?.status ?? "Pending") && !data.approvedAt) {
    if (data.status !== "Cancelled" || before?.approvedAt) {
      throw new HttpError(400, "Request status follows its tasks. Update tasks in Assign Tasks.");
    }
  }
  return data;
}

export async function afterRequestWrite(tx: Tx, record: Row | null, before?: Row | null) {
  if (!record?.approvedAt || before?.approvedAt) return;
  // The CRUD pre-read may predate another approval waiting on the same lock.
  if (await tx.workOrder.count({ where: { requestId: record.id } })) return;
  const categories: string[] = record.categories.length ? record.categories : [record.category];
  for (const category of categories) {
    await tx.workOrder.create({ data: {
      code: await nextCode(tx, "WO"), requestId: record.id, category,
      task: `${category}: ${record.description}`, location: (await tx.unit.findUnique({ where: { id: record.unitId ?? "" } }))?.unitNumber ?? "Common area",
      priority: record.priority, status: "Pending",
    } });
  }
}

export async function prepareTask(input: Row, tx: Tx, existing?: Row) {
  const requestId = existing?.requestId ?? input.requestId;
  const request = requestId ? await lockRequest(tx, requestId) : null;
  const before = existing ? await tx.workOrder.findUnique({ where: { id: existing.id } }) : null;
  if (existing && !before) throw new HttpError(404, "Task not found");
  if (before && input.requestId !== undefined && input.requestId !== before.requestId) throw new HttpError(400, "A task cannot be moved to another request");
  if (request && (!request.approvedAt || request.status === "Cancelled")) throw new HttpError(400, "Approve the request before assigning tasks");
  const merged: Row = { ...before, ...input };
  if (before) {
    if (["Completed", "Cancelled"].includes(before.status)) throw new HttpError(400, "This task is closed. Create a follow-up to retain its history.");
    for (const field of ["staffId", "technicianId", "department", "category", "followUpOfId", "complaintReason"] as const) {
      const fillsAssignee = (field === "staffId" || field === "technicianId") && !before[field];
      if (input[field] !== undefined && input[field] !== before[field] && !fillsAssignee && (before.staffId || before.technicianId || before.department || field === "followUpOfId" || field === "complaintReason")) {
        throw new HttpError(400, "Create a follow-up task to change the assignment and preserve history");
      }
    }
  }
  if (merged.staffId) {
    const staff = await tx.staff.findUnique({ where: { id: merged.staffId } });
    if (!staff || staff.status !== "Active") throw new HttpError(400, "Choose an active employee or manager");
  }
  if (merged.technicianId) {
    const tech = await tx.technician.findUnique({ where: { id: merged.technicianId } });
    if (!tech || tech.status === "Off Duty") throw new HttpError(400, "Choose an available technician");
  }
  if (["In Progress", "Completed"].includes(merged.status) && !merged.staffId && !merged.technicianId && !merged.department) throw new HttpError(400, "Assign a person or department before starting work");
  if (!before && merged.status !== "Pending") throw new HttpError(400, "New tasks start as Pending");
  if (!before && merged.followUpOfId) {
    const source = await tx.workOrder.findUnique({ where: { id: merged.followUpOfId } });
    if (!source || !requestId || source.requestId !== requestId) throw new HttpError(400, "Follow-up must reference a task from the same request");
    if (!merged.complaintReason) throw new HttpError(400, "Enter the complaint or reassignment reason");
  }
  if (!before && request?.status === "Completed" && !merged.followUpOfId) throw new HttpError(400, "Use a follow-up task to reopen completed work");
  return input;
}

export async function syncRequestStatus(tx: Tx, requestId: string) {
  const tasks = await tx.workOrder.findMany({ where: { requestId } });
  const active = tasks.filter(t => t.status !== "Cancelled");
  const status = active.length && active.every(t => t.status === "Completed") ? "Completed"
    : active.some(t => t.status === "In Progress" || t.status === "Completed") ? "In Progress" : "Pending";
  await tx.maintenanceRequest.update({ where: { id: requestId }, data: { status } });
}

export async function afterTaskWrite(tx: Tx, record: Row | null, before?: Row | null) {
  if (!record) return;
  let supersededTechnician: string | null = null;
  if (!before && record.followUpOfId) {
    const source = await tx.workOrder.findUnique({ where: { id: record.followUpOfId } });
    if (source && !["Completed", "Cancelled"].includes(source.status)) {
      await tx.workOrder.update({ where: { id: source.id }, data: { status: "Cancelled" } });
      supersededTechnician = source.technicianId;
    }
  }
  if (record.requestId) await syncRequestStatus(tx, record.requestId);
  if (record.staffId && record.staffId !== before?.staffId) {
    await tx.notification.create({ data: {
      code: await nextCode(tx, "NOT"), staffId: record.staffId, requestId: record.requestId,
      title: "New service task assigned", message: `${record.code}: ${record.task}`, type: "REQUEST_ASSIGNED",
    } });
    sendPushToStaff({
      staffId: record.staffId,
      title: "New Service Task Assigned",
      body: `${record.code}: ${record.task}`,
      client: tx,
      data: {
        type: "REQUEST_ASSIGNED",
        taskId: record.id,
        taskCode: record.code,
        status: record.status,
      },
    }).catch((err) => {
      console.error("[PushNotification] Error in background push on assign:", err);
    });
  } else if (record.staffId && before && record.status !== before.status) {
    if (record.status === "Pending" || record.status === "In Progress") {
      const isPending = record.status === "Pending";
      const title = isPending ? "Service Task Pending" : "Service Task Active (In Progress)";
      await tx.notification.create({ data: {
        code: await nextCode(tx, "NOT"), staffId: record.staffId, requestId: record.requestId,
        title, message: `${record.code}: ${record.task} (${record.status})`,
        type: isPending ? "TASK_PENDING" : "TASK_ACTIVE",
      } });
      sendPushToStaff({
        staffId: record.staffId,
        title,
        body: `${record.code}: ${record.task} (${record.status})`,
        client: tx,
        data: {
          type: isPending ? "TASK_PENDING" : "TASK_ACTIVE",
          taskId: record.id,
          taskCode: record.code,
          status: record.status,
        },
      }).catch((err) => {
        console.error("[PushNotification] Error in background push on status change:", err);
      });
    }
  }
  for (const technicianId of new Set([record.technicianId, before?.technicianId, supersededTechnician].filter(Boolean))) {
    const open = await tx.workOrder.count({ where: { technicianId, status: { in: ["Pending", "In Progress"] } } });
    await tx.technician.updateMany({ where: { id: technicianId, status: { not: "Off Duty" } }, data: { status: open ? "On Job" : "Available" } });
  }
}

export function serializeTask(r: Row) {
  const assignees = [r.staff?.name, r.technician?.name].filter(Boolean);
  return { id: r.id, code: r.code, requestId: r.requestId, requestCode: r.request?.code,
    task: r.task, category: r.category, location: r.location, priority: r.priority, status: r.status,
    staffId: r.staffId, technicianId: r.technicianId, department: r.department,
    assignedStaff: r.staff?.name ?? "Unassigned",
    assignedTo: assignees.join(" / ") || r.department || "Unassigned",
    technician: r.technician?.name ?? "Unassigned", followUpOfId: r.followUpOfId,
    followUpCode: r.followUpOf?.code, complaintReason: r.complaintReason, date: d(r.date), createdAt: dt(r.createdAt) };
}

export async function updateStaffTask(tx: Tx, staffId: string, id: string, status: string) {
  const task = await tx.workOrder.findFirst({ where: { id, staffId } });
  if (!task) throw new HttpError(404, "Assigned task not found");
  const data = await prepareTask({ status }, tx, task);
  const updated = await tx.workOrder.update({ where: { id }, data });
  await afterTaskWrite(tx, updated, task);
  return updated;
}
