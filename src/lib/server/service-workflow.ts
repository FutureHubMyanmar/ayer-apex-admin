import type { Row, Tx } from "./resources/types";
import type { Prisma } from "@prisma/client";
import { HttpError } from "./session";
import { nextCode } from "./codes";
import { d, dt } from "./format";
import { getResidentFcmToken, sendPushToResident, sendPushToStaff } from "./push-notification";
import { lockVip, vipStaffTypes } from "./vip-visit";
import { notifyVipStatus } from "./vip-notifications";
import { visitorNameFromImage } from "./vip-recognition";

export const taskStaffFields = { id: true, name: true, department: true, position: true } as const;
export const taskStaffInclude = {
  staff: { select: taskStaffFields },
  assignees: { include: { staff: { select: taskStaffFields } }, orderBy: { staffId: "asc" } },
} as const;

export function taskAssignedTo(staffId: string): Prisma.WorkOrderWhereInput {
  return { OR: [{ staffId }, { assignees: { some: { staffId } } }, { technician: { mobileStaffId: staffId } }] };
}

export const completedFollowUpForReview = {
  where: { status: "Completed", followUpOfId: { not: null } },
  orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  select: { id: true },
  take: 1,
} satisfies Prisma.MaintenanceRequest$workOrdersArgs;

export function reworkReviewNotificationId(taskId: string) {
  return `rework-review-${taskId}`;
}

const residentReworkPrefix = "Rework for ";

export function residentReworkTitle(taskCode: string, reason: string) {
  return `${residentReworkPrefix}${taskCode}: ${reason}`;
}

export function isResidentReworkTask(task: { followUpOfId?: string | null; task?: string | null }) {
  return Boolean(task.followUpOfId && task.task?.startsWith(residentReworkPrefix));
}

export const REWORK_STARTED_NOTIFICATION = "RESIDENT_REWORK_STARTED";

export async function saveReworkStartNotification(tx: Tx, taskId: string, requestId: string, requestCode: string) {
  const event = {
    id: `rework-start-${taskId}`,
    title: "Rework has started",
    message: `The servicer has started rework on your service request ${requestCode}.`,
  };
  const { count } = await tx.notification.createMany({
    data: { ...event, requestId, code: await nextCode(tx, "NOT"), type: REWORK_STARTED_NOTIFICATION },
    skipDuplicates: true,
  });
  return count ? event : null;
}

function staffIdsFor(task?: Row | null): string[] {
  const ids = (task?.assignees ?? []).map((assignee: { staffId: string }) => assignee.staffId);
  return [...new Set<string>(task?.staffId ? [task.staffId, ...ids] : ids)];
}

// All changes to a request and its tasks serialize on the parent request row.
async function lockRequest(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "MaintenanceRequest" WHERE "id" = ${id} FOR UPDATE`;
  const request = await tx.maintenanceRequest.findUnique({ where: { id } });
  if (!request) throw new HttpError(404, "Request not found");
  return request;
}

export function extractDeclineReason(description?: string | null): string | null {
  if (!description) return null;
  const match = description.match(/(?:^|\n)Decline reason:\s*(.+)$/m);
  return match?.[1]?.trim() || null;
}

export async function prepareRequest(input: Row, tx: Tx, existing?: Row) {
  const { approve, declineReason, ...data } = input;
  if ([input.category, ...(input.categories ?? [])].some(value => value?.toLowerCase() === "vip-visitor")) {
    throw new HttpError(400, "Create a VIP visit separately from service requests");
  }
  const before = existing ? await lockRequest(tx, existing.id) : null;
  if (data.status === "Rework Requested" && before?.status !== data.status) {
    throw new HttpError(400, "Rework must be requested by the resident");
  }
  if (before?.approvedAt && (data.category !== undefined || data.categories !== undefined)) {
    const categories = data.categories?.length ? data.categories : [data.category ?? before.category];
    if (JSON.stringify(categories) !== JSON.stringify(before.categories)) {
      throw new HttpError(400, "Service types are fixed after approval. Add another task for additional work.");
    }
  }
  if (data.categories !== undefined) {
    data.categories = [...new Set(data.categories.length ? data.categories : [data.category ?? before?.category])];
    if ((data.category ?? before?.category) !== "VIP-Visitor") data.category = data.categories[0];
  }
  if (approve) {
    if (!before || ["Cancelled", "Declined"].includes(before.status)) throw new HttpError(400, "Only an existing active request can be approved");
    if (!before.approvedAt) {
      data.approvedAt = new Date();
      data.status = "Pending";
    }
  }
  if (data.status && data.status !== (before?.status ?? "Pending") && !data.approvedAt) {
    if (!["Cancelled", "Declined"].includes(data.status) || before?.approvedAt) {
      throw new HttpError(400, "Request status follows its tasks. Update tasks in Assign Tasks.");
    }
  }
  if (data.status === "Declined" && typeof declineReason === "string" && declineReason.trim()) {
    const baseDescription = String(data.description ?? before?.description ?? "").replace(/\n?Decline reason:.*$/m, "").trim();
    data.description = `${baseDescription}\nDecline reason: ${declineReason.trim()}`;
  }
  return data;
}

export async function afterRequestWrite(tx: Tx, record: Row | null, before?: Row | null) {
  // When a new maintenance request is created via Admin Web, notify active Managers on mobile.
  if (!before && record && record.category !== "VIP-Visitor") {
    const unit = record.unitId
      ? await tx.unit.findUnique({ where: { id: record.unitId }, select: { unitNumber: true } })
      : null;
    const unitNum = unit?.unitNumber?.trim();
    const title = `New service request ${record.code}`;
    const message = `A new ${String(record.category || "maintenance").toLowerCase()} request${unitNum ? ` for Unit #${unitNum}` : ""} has arrived.`;
    const now = new Date();
    const managers = await tx.staff.findMany({
      where: {
        status: "Active",
        OR: [
          { staffType: { is: { status: "Active", name: { contains: "manager", mode: "insensitive" } } } },
          { position: { contains: "manager", mode: "insensitive" } },
        ],
      },
      select: { id: true },
    });
    for (const manager of managers) {
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          staffId: manager.id,
          requestId: record.id,
          type: "REQUEST_SUBMITTED",
          title,
          message,
          createdAt: now,
        },
      });
      await tx.pushDelivery.create({
        data: {
          staffId: manager.id,
          title,
          body: message,
          data: {
            type: "REQUEST_SUBMITTED",
            requestId: record.id,
            requestCode: record.code,
            category: record.category,
            status: record.status,
          },
        },
      });
    }
  }
  if (record?.status === "Declined" && before?.status !== "Declined" && record.unitId) {
    const residents = await tx.resident.findMany({
      where: { unitId: record.unitId, status: "Active" },
      select: { id: true },
    });
    const reason = extractDeclineReason(record.description);
    const title = `Service request ${record.code} declined`;
    const body = `Management could not approve your request.${reason ? ` ${reason}` : ""} Please contact reception if you have questions.`;
    void (async () => {
      const seenTokens = new Set<string>();
      for (const r of residents) {
        const token = await getResidentFcmToken(r.id);
        if (!token || seenTokens.has(token)) continue;
        seenTokens.add(token);
        sendPushToResident({
          residentId: r.id,
          title,
          body,
          data: {
            type: "REQUEST_STATUS_UPDATED",
            recipientRole: "resident",
            requestId: record.id,
            status: "Declined",
          },
        }).catch((err) => console.error("[PushNotification] Resident decline push failed:", err));
      }
    })();
  }
  if (!record?.approvedAt || before?.approvedAt) return;
  // Notify the resident on mobile when Admin Web approves their service request.
  if (record.unitId && record.category !== "VIP-Visitor") {
    const residents = await tx.resident.findMany({
      where: { unitId: record.unitId, status: "Active" },
      select: { id: true },
    });
    const title = `Service request ${record.code} approved`;
    const body = `Management has approved your ${record.category.toLowerCase()} request. We'll notify you when a technician starts work.`;
    void (async () => {
      const seenTokens = new Set<string>();
      for (const r of residents) {
        const token = await getResidentFcmToken(r.id);
        if (!token || seenTokens.has(token)) continue;
        seenTokens.add(token);
        sendPushToResident({
          residentId: r.id,
          title,
          body,
          data: {
            type: "REQUEST_STATUS_UPDATED",
            recipientRole: "resident",
            requestId: record.id,
            status: "Approved",
          },
        }).catch((err) => console.error("[PushNotification] Resident approve push failed:", err));
      }
    })();
  }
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
  if (existing?.parkingId) throw new HttpError(400, "Complete parking tasks through Parking Bills");
  const visitRef = input.requestId && !existing
    ? await tx.vipVisitor.findUnique({ where: { id: input.requestId }, select: { id: true } }) : null;
  const vipId = existing?.vipId ?? visitRef?.id;
  if (vipId) {
    if (input.requestId && input.requestId !== vipId) throw new HttpError(400, "Cannot move a VIP task");
    await lockVip(tx, vipId);
    const visit = await tx.vipVisitor.findUniqueOrThrow({ where: { id: vipId } });
    if (["Completed", "Cancelled"].includes(visit.status)) throw new HttpError(400, "VIP visit is closed");
    input = { ...input, requestId: null, vipId, category: "VIP-Visitor" };
  }
  const requestId = existing?.requestId ?? input.requestId;
  const request = requestId ? await lockRequest(tx, requestId) : null;
  if (existing) await tx.$queryRaw`SELECT "id" FROM "WorkOrder" WHERE "id" = ${existing.id} FOR UPDATE`;
  const before = existing ? await tx.workOrder.findUnique({ where: { id: existing.id }, include: { assignees: { select: { staffId: true } } } }) : null;
  if (existing && !before) throw new HttpError(404, "Task not found");
  // The after-write hook needs the snapshot taken under the task lock.
  if (existing && before) Object.assign(existing, before);
  if (before && input.requestId !== undefined && input.requestId !== before.requestId) throw new HttpError(400, "A task cannot be moved to another request");
  if (request && (!request.approvedAt || request.status === "Cancelled")) throw new HttpError(400, "Approve the request before assigning tasks");
  const merged: Row = { ...before, ...input };
  const { staffIds, ...data } = input;
  const previousIds = staffIdsFor(before);
  const chosenIds: string[] = staffIds !== undefined ? [...new Set<string>(staffIds)]
    : input.staffId === undefined ? previousIds
    : input.staffId ? [...new Set<string>([input.staffId, ...previousIds])] : [];
  if (staffIds !== undefined && input.staffId && !chosenIds.includes(input.staffId)) {
    throw new HttpError(400, "Primary staff must be one of the assigned staff members");
  }
  if (before) {
    if (["Completed", "Cancelled"].includes(before.status)) throw new HttpError(400, "This task is closed. Create a follow-up to retain its history.");
    if (previousIds.some(id => !chosenIds.includes(id)) || (input.staffId !== undefined && before.staffId && input.staffId !== before.staffId)) {
      throw new HttpError(400, "Create a follow-up task to change the assignment and preserve history");
    }
    for (const field of ["technicianId", "department", "category", "followUpOfId", "complaintReason"] as const) {
      const fillsAssignee = (field === "technicianId" || field === "department" && staffIds !== undefined) && !before[field];
      if (input[field] !== undefined && input[field] !== before[field] && !fillsAssignee && (previousIds.length || before.technicianId || before.department || field === "followUpOfId" || field === "complaintReason")) {
        throw new HttpError(400, "Create a follow-up task to change the assignment and preserve history");
      }
    }
  }
  const addedIds = chosenIds.filter(id => !previousIds.includes(id));
  const verifiesDepartment = staffIds !== undefined && !!merged.department;
  const fillsDepartment = verifiesDepartment && input.department !== undefined && input.department !== before?.department;
  const checkIds = fillsDepartment ? chosenIds : addedIds;
  if (checkIds.length) {
    const staff = await tx.staff.findMany({
      where: {
        id: { in: checkIds }, status: "Active",
        staffType: vipId ? { is: { status: "Active", name: {
          in: vipStaffTypes, mode: "insensitive",
        } } } : undefined,
      },
      select: { id: true, department: true },
    });
    if (staff.length !== checkIds.length) throw new HttpError(400, "Choose an active employee or manager");
    if (verifiesDepartment && staff.some(person => person.department?.trim().toLowerCase() !== merged.department.trim().toLowerCase())) {
      throw new HttpError(400, "Choose staff from the selected department");
    }
  }
  if (merged.technicianId) {
    const tech = await tx.technician.findUnique({ where: { id: merged.technicianId } });
    if (!tech || tech.status === "Off Duty") throw new HttpError(400, "Choose an available technician");
  }
  if (["In Progress", "Completed"].includes(merged.status) && !chosenIds.length && !merged.technicianId && !merged.department) throw new HttpError(400, "Assign a person or department before starting work");
  if (!before && merged.status !== "Pending") throw new HttpError(400, "New tasks start as Pending");
  if (!before && merged.followUpOfId) {
    const source = await tx.workOrder.findUnique({ where: { id: merged.followUpOfId } });
    if (!source || (vipId ? source.vipId !== vipId : !requestId || source.requestId !== requestId)) throw new HttpError(400, "Follow-up must reference a task from the same request");
    if (!merged.complaintReason) throw new HttpError(400, "Enter the complaint or reassignment reason");
  }
  if (!before && request?.status === "Completed" && !merged.followUpOfId) throw new HttpError(400, "Use a follow-up task to reopen completed work");
  if (staffIds !== undefined || input.staffId !== undefined) {
    data.staffId = before?.staffId ?? input.staffId ?? chosenIds[0] ?? null;
    if (addedIds.length) data.assignees = { createMany: { data: addedIds.map(staffId => ({ staffId })), skipDuplicates: true } };
  }
  return data;
}

export async function syncRequestStatus(tx: Tx, requestId: string) {
  const [request, tasks] = await Promise.all([
    tx.maintenanceRequest.findUnique({ where: { id: requestId }, select: { category: true, unitId: true, status: true } }),
    tx.workOrder.findMany({ where: { requestId } }),
  ]);
  if (!request || request.status === "Cancelled" || request.status === "Declined") return;
  const active = tasks.filter(t => t.status !== "Cancelled");
  const allTasksDone = active.length > 0 && active.every(t => t.status === "Completed");
  const requiresResidentApproval = Boolean(request.unitId) && request.category !== "VIP-Visitor";
  const waitingForReworkAssignment = request.status === "Rework Requested" && active.some(task =>
    task.followUpOfId && task.status === "Pending" && !task.staffId && !task.technicianId && !task.department,
  );
  if (waitingForReworkAssignment) return;
  // The completed work belongs to the previous attempt until the assigned rework starts.
  const pendingResidentRework = active.some(t => t.status === "Pending" && isResidentReworkTask(t));
  const workInProgress = active.some(t => t.status === "In Progress");
  const hasCompletedWork = active.some(t => t.status === "Completed");
  const status = allTasksDone
    ? (requiresResidentApproval && request.status !== "Completed" ? "Done" : "Completed")
    : workInProgress || (!pendingResidentRework && hasCompletedWork) ? "In Progress" : "Pending";
  await tx.maintenanceRequest.update({ where: { id: requestId }, data: { status } });
}

export async function afterTaskWrite(tx: Tx, record: Row | null, before?: Row | null, push = sendPushToStaff, actorStaffId?: string) {
  if (!record) return;
  let supersededTechnician: string | null = null;
  if (!before && record.followUpOfId) {
    const source = await tx.workOrder.findUnique({ where: { id: record.followUpOfId } });
    if (source && !["Completed", "Cancelled"].includes(source.status)) {
      await tx.workOrder.update({ where: { id: source.id }, data: { status: "Cancelled" } });
      supersededTechnician = source.technicianId;
    }
  }
  if (record.vipId) {
    // The visit is locked before its tasks in prepareTask. Do not fan out service alerts as well.
    const visit = await tx.vipVisitor.findUniqueOrThrow({
      where: { id: record.vipId },
      include: {
        workOrders: { select: { status: true } },
        vipIdentity: { select: { displayName: true } },
        visitorImage: { select: { fileName: true } },
      },
    });
    const active = visit.workOrders.filter(t => t.status !== "Cancelled");
    const status = !active.length ? "Cancelled" : active.every(t => t.status === "Completed") ? "Completed"
      : active.some(t => ["In Progress", "Completed"].includes(t.status)) ? "In Progress" : "Pending";
    if (status !== visit.status) {
      await tx.vipVisitor.update({ where: { id: visit.id }, data: { status } });
      await notifyVipStatus(tx, {
        requestId: visit.id, code: visit.code, host: visit.host, location: record.location,
        actorStaffId, assignedIds: staffIdsFor(before),
        taskId: record.id, taskCode: record.code, capturedAt: visit.registeredAt, status,
        visitorName: visit.description.match(/VIP:\s*([^·\n]+)/i)?.[1]?.trim() ||
          visitorNameFromImage(visit.visitorImage?.fileName, visit.vipIdentity?.displayName),
      });
    }
    return;
  }
  if (record.requestId) await syncRequestStatus(tx, record.requestId);
  if (
    record.requestId &&
    record.category !== "VIP-Visitor" &&
    !actorStaffId &&
    before &&
    record.status !== before.status &&
    ["Pending", "In Progress", "Completed"].includes(record.status)
  ) {
    const reqInfo = await tx.maintenanceRequest.findUnique({
      where: { id: record.requestId },
      select: { code: true, status: true, unit: { select: { unitNumber: true } } },
    });
    const rawUnit = reqInfo?.unit?.unitNumber?.trim();
    const unitLabel = rawUnit
      ? (/^(unit|room)\b/i.test(rawUnit) ? rawUnit : `Unit #${rawUnit}`)
      : "";
    const isPending = record.status === "Pending";
    const isCompleted = record.status === "Completed";
    const isDone = isCompleted && reqInfo?.status === "Done";
    const notifType = isPending
      ? "TASK_PENDING"
      : isCompleted
        ? "TASK_COMPLETED"
        : "TASK_IN_PROGRESS";
    const title = isPending
      ? (unitLabel ? `Task pending in ${unitLabel}` : "Service task pending")
      : isDone
        ? (unitLabel ? `Task marked Done in ${unitLabel}` : "Service task marked Done")
        : isCompleted
          ? (unitLabel ? `Task completed in ${unitLabel}` : "Service task completed")
          : (unitLabel ? `Work in progress in ${unitLabel}` : "Service task in progress");
    const message = isPending
      ? `${record.code} for ${reqInfo?.code ?? "request"} is now Pending.`
      : isDone
        ? `${record.code} for ${reqInfo?.code ?? "request"} is Done and awaiting resident confirmation.`
        : isCompleted
          ? `${record.code} for ${reqInfo?.code ?? "request"} has been completed.`
          : `${record.code} for ${reqInfo?.code ?? "request"} is now In Progress.`;
    const now = new Date();
    const managers = await tx.staff.findMany({
      where: {
        status: "Active",
        OR: [
          { staffType: { is: { status: "Active", name: { contains: "manager", mode: "insensitive" } } } },
          { position: { contains: "manager", mode: "insensitive" } },
        ],
      },
      select: { id: true },
    });
    for (const manager of managers) {
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          staffId: manager.id,
          requestId: record.requestId,
          type: notifType,
          title,
          message,
          createdAt: now,
        },
      });
      await tx.pushDelivery.create({
        data: {
          staffId: manager.id,
          title,
          body: message,
          data: {
            type: notifType,
            taskId: record.id,
            taskCode: record.code,
            requestId: record.requestId,
            status: isDone ? "Done" : record.status,
          },
        },
      });
    }
  }
  const technicianIds = [...new Set([before?.technicianId, record.technicianId].filter(Boolean))];
  const technicians = technicianIds.length ? await tx.technician.findMany({
    where: { id: { in: technicianIds }, mobileStaff: { is: { status: "Active", mobilePassword: { not: null } } } },
    select: { id: true, mobileStaffId: true },
  }) : [];
  const technicianStaff = technicians.find(technician => technician.id === record.technicianId)?.mobileStaffId;
  const previousTechnicianStaff = technicians.find(technician => technician.id === before?.technicianId)?.mobileStaffId;
  const prior = new Set(staffIdsFor(before));
  if (previousTechnicianStaff) prior.add(previousTechnicianStaff);
  const assigned = await tx.workOrderAssignee.findMany({ where: { workOrderId: record.id }, select: { staffId: true } });
  const directRecipients = new Set(staffIdsFor({ ...record, assignees: assigned }));
  const recipients = new Set(directRecipients);
  if (technicianStaff) recipients.add(technicianStaff);
  for (const staffId of recipients) {
    const newlyAssigned = !prior.has(staffId);
    if (!newlyAssigned && actorStaffId && staffId === actorStaffId) continue;
    if (!newlyAssigned && !(before && record.status !== before.status && ["Pending", "In Progress"].includes(record.status))) continue;
    const type = newlyAssigned ? "REQUEST_ASSIGNED" : record.status === "Pending" ? "TASK_PENDING" : "TASK_ACTIVE";
    const title = newlyAssigned ? "New Service Task Assigned" : record.status === "Pending" ? "Service Task Pending" : "Service Task Active (In Progress)";
    const message = record.code + ": " + record.task + (newlyAssigned ? "" : " (" + record.status + ")");
    await tx.notification.create({ data: {
      code: await nextCode(tx, "NOT"), staffId, requestId: record.requestId,
      title: newlyAssigned ? "New service task assigned" : title, message, type,
    } });
    await tx.pushDelivery.create({ data: { staffId, title, body: message,
      data: { type, taskId: record.id, taskCode: record.code, status: record.status,
        ...(!directRecipients.has(staffId) ? { technicianId: record.technicianId } : {}) },
    } });
  }
  for (const technicianId of new Set([record.technicianId, before?.technicianId, supersededTechnician].filter(Boolean))) {
    const open = await tx.workOrder.count({ where: { technicianId, status: { in: ["Pending", "In Progress"] } } });
    await tx.technician.updateMany({ where: { id: technicianId, status: { not: "Off Duty" } }, data: { status: open ? "On Job" : "Available" } });
  }
}

export function serializeTask(r: Row) {
  const staff = new Map<string, { id: string; name: string; department?: string | null; position?: string | null }>();
  if (r.staff) staff.set(r.staff.id ?? r.staffId, { ...r.staff, id: r.staff.id ?? r.staffId });
  for (const assignee of r.assignees ?? []) if (assignee.staff) staff.set(assignee.staffId, assignee.staff);
  const staffNames = [...staff.values()].map(person => person.name);
  const assignees = [...staffNames, r.technician?.name].filter(Boolean);
  return { id: r.id, code: r.code, requestId: r.vipId ?? r.requestId, requestCode: r.vip?.code ?? r.request?.code,
    task: r.task, category: r.category, location: r.location, priority: r.priority, status: r.status,
    staffId: r.staffId, technicianId: r.technicianId, department: r.department,
    staffIds: staffIdsFor(r), assignedStaffMembers: [...staff.values()],
    assignedStaff: staffNames.join(", ") || "Unassigned",
    assignedTo: assignees.join(" / ") || r.department || "Unassigned",
    technician: r.technician?.name ?? "Unassigned", followUpOfId: r.followUpOfId,
    followUpCode: r.followUpOf?.code, complaintReason: r.complaintReason,
    date: d(r.date), createdAt: dt(r.createdAt) };
}

export async function updateStaffTask(tx: Tx, staffId: string, id: string, status: string, push = sendPushToStaff) {
  const task = await tx.workOrder.findFirst({ where: { id, ...taskAssignedTo(staffId) } });
  if (!task) throw new HttpError(404, "Assigned task not found");
  const data = await prepareTask({ status }, tx, task);
  const updated = await tx.workOrder.update({ where: { id }, data });
  await afterTaskWrite(tx, updated, task, push, staffId);
  return updated;
}
