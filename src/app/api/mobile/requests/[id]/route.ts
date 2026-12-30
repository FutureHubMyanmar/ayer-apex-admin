import {mobileDomainWrite,mobileModuleWhere} from "@/lib/server/native-modules";
import { employeeRoleWhere } from "@/lib/server/employee-role";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { dt } from "@/lib/server/format";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { getResidentFcmToken, sendPushToResident } from "@/lib/server/push-notification";
import { rolePermissions } from "@/lib/service-permissions";
import { residentReworkTitle } from "@/lib/server/service-workflow";

export const dynamic = "force-dynamic";

const reviewBody = z.union([z.object({
  action: z.literal("request_rework"),
  taskId: z.string().trim().min(1),
  reason: z.string().trim().min(3, "Describe what needs to be redone").max(1000),
}), z.object({
  action: z.enum(["complete"]).optional(),
  status: z.enum(["Completed"]).optional(),
}).refine((data) => data.action === "complete" || data.status === "Completed", {
  message: "Unsupported request action",
})]);

function formatUnitLabel(unitNumber?: string | null) {
  const raw = unitNumber?.trim();
  if (!raw) return "";
  return /^(unit|room)\b/i.test(raw) ? raw : `Unit #${raw}`;
}

/** Resident reviews work on a Done service request. */
export const PATCH = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const resident = await requireResident(req);
  const unitId = requireUnit(resident);
  const review = reviewBody.parse(await req.json());
  const rework = review.action === "request_rework";

  const { updated, unitLabel } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "MaintenanceRequest" WHERE "id" = ${params.id} FOR UPDATE`;
    const existing = await tx.maintenanceRequest.findFirst({
      where: { id: params.id, unitId },
      include: {
        unit: { select: { unitNumber: true } },
        workOrders: {
          include: { assignees: { select: { staffId: true } } },
        },
      },
    });
    if (!existing) throw new HttpError(404, "Service request not found");
    const actor={...resident,department:null};
    const transitionPatch=await mobileDomainWrite(tx,"maintenance-requests",actor,existing,"transition",[],rework?"Rework Requested":"Completed");

    if (existing.status === "Completed") {
      throw new HttpError(400, "This service request is already closed");
    }
    if (existing.status !== "Done") {
      throw new HttpError(400, rework
        ? "Only a request marked as Done by the technician can be sent for rework"
        : "Only a request marked as Done by the technician can be completed");
    }

    const label = formatUnitLabel(existing.unit?.unitNumber);
    if (rework) {
      if (!existing.approvedAt) throw new HttpError(400, "This request has not been approved");
      const task = await tx.workOrder.findFirst({
        where: {
          id: review.taskId,
          requestId: existing.id,
          status: "Completed",
          followUps: { none: { status: { not: "Cancelled" } } },
        },
      });
      if (!task) throw new HttpError(400, "Select a completed task from this request");
      const visibleTasks=await mobileModuleWhere("work-orders",actor,tx);
      if(visibleTasks && !visibleTasks.in.includes(task.id)) throw new HttpError(403,"Record access denied");
      const followup=await tx.workOrder.create({ data: {
        code: await nextCode(tx, "WO"), requestId: existing.id, followUpOfId: task.id,
        category: task.category, priority: task.priority, location: task.location,
        task: residentReworkTitle(task.code, review.reason), complaintReason: review.reason, status: "Pending",
      } });
      await mobileDomainWrite(tx,"work-orders",actor,followup,"create",["task","complaint-reason"]);
    }

    const saved = await tx.maintenanceRequest.update({
      where: { id: existing.id },
      data: {...transitionPatch, status: rework ? "Rework Requested" : "Completed" },
    });

    const now = new Date();
    const notifType = rework ? "REQUEST_REWORK_REQUESTED" : "REQUEST_COMPLETED_BY_RESIDENT";
    const notifTitle = rework ? `Rework requested for ${saved.code}` : `Service request ${saved.code} completed`;
    const notifMessage = rework
      ? `The resident${label ? ` of ${label}` : ""} requested rework: ${review.reason}`
      : `The resident${label ? ` of ${label}` : ""} confirmed the work and completed service request ${saved.code}.`;
    const [users, managers] = await Promise.all([
      tx.user.findMany({
        where: {
          status: "Active",
          role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } },
        },
        include: { role: true },
      }),
      tx.staff.findMany({
        where: {
          status: "Active",
          ...employeeRoleWhere({ equals: "Manager", mode: "insensitive" }),
        },
        select: { id: true },
      }),
    ]);
    for (const user of users) {
      if (!rolePermissions(user.role?.permissions).includes("maintenance")) continue;
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          userId: user.id,
          requestId: saved.id,
          type: notifType,
          title: notifTitle,
          message: notifMessage,
          createdAt: now,
        },
      });
    }
    const managerIds = new Set(managers.map((m) => m.id));
    for (const manager of managers) {
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          staffId: manager.id,
          requestId: saved.id,
          type: notifType,
          title: notifTitle,
          message: notifMessage,
          createdAt: now,
        },
      });
      await tx.pushDelivery.create({
        data: {
          staffId: manager.id,
          title: notifTitle,
          body: notifMessage,
          data: {
            type: notifType,
            requestId: saved.id,
            requestCode: saved.code,
            status: saved.status,
          },
        },
      });
    }

    // Also notify all assigned servicers on mobile when resident confirms Completed or requests rework.
    const servicerIds = new Set<string>();
    if (existing.staffId) servicerIds.add(existing.staffId);
    for (const wo of existing.workOrders) {
      if (wo.status === "Cancelled") continue;
      if (wo.staffId) servicerIds.add(wo.staffId);
      for (const a of wo.assignees) servicerIds.add(a.staffId);
    }
    for (const servicerId of servicerIds) {
      if (managerIds.has(servicerId)) continue;
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          staffId: servicerId,
          requestId: saved.id,
          type: notifType,
          title: notifTitle,
          message: notifMessage,
          createdAt: now,
        },
      });
      await tx.pushDelivery.create({
        data: {
          staffId: servicerId,
          title: notifTitle,
          body: notifMessage,
          data: {
            type: notifType,
            requestId: saved.id,
            requestCode: saved.code,
            status: saved.status,
          },
        },
      });
    }

    return { updated: saved, unitLabel: label };
  });

  if (rework) {
    return NextResponse.json({ id: updated.id, code: updated.code, status: updated.status });
  }

  const residents = await prisma.resident.findMany({
    where: { unitId, status: "Active" },
    select: { id: true },
  });
  const seenTokens = new Set<string>();
  const pushTitle = "Service request closed";
  const pushBody = `Thank you for confirming the work${unitLabel ? ` in ${unitLabel}` : ""}. Your service request ${updated.code} is now closed.`;
  for (const r of residents) {
    const token = await getResidentFcmToken(r.id);
    if (!token || seenTokens.has(token)) continue;
    seenTokens.add(token);
    sendPushToResident({
      residentId: r.id,
      title: pushTitle,
      body: pushBody,
      data: {
        type: "REQUEST_STATUS_UPDATED",
        recipientRole: "resident",
        requestId: updated.id,
        status: "Completed",
      },
    }).catch((err) => console.error("[PushNotification] Resident close push failed:", err));
  }

  return NextResponse.json({
    id: updated.id,
    code: updated.code,
    status: updated.status,
    doneAt: dt(updated.updatedAt),
  });
});

export const POST = PATCH;

/** Resident cancels an open service request (and any open assigned tasks). */
export const DELETE = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const resident = await requireResident(req);
  const unitId = requireUnit(resident);

  const { updated, unitLabel, category } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "MaintenanceRequest" WHERE "id" = ${params.id} FOR UPDATE`;
    const existing = await tx.maintenanceRequest.findFirst({
      where: { id: params.id, unitId },
      include: {
        unit: { select: { unitNumber: true } },
        workOrders: {
          include: { assignees: { select: { staffId: true } } },
        },
      },
    });
    if (!existing) throw new HttpError(404, "Service request not found");
    const transitionPatch=await mobileDomainWrite(tx,"maintenance-requests",{...resident,department:null},existing,"transition",[],"Cancelled");

    if (["Completed", "Cancelled", "Declined"].includes(existing.status)) {
      throw new HttpError(400, "This service request can no longer be cancelled");
    }
    if (existing.status === "Done") {
      throw new HttpError(400, "Work has already been marked Done and cannot be cancelled");
    }

    const saved = await tx.maintenanceRequest.update({
      where: { id: existing.id },
      data: {...transitionPatch,status:"Cancelled"},
    });

    const openTasks = existing.workOrders.filter(
      (task) => !["Completed", "Cancelled"].includes(task.status),
    );
    if (openTasks.length) {
      await tx.workOrder.updateMany({
        where: { id: { in: openTasks.map((t) => t.id) } },
        data: { status: "Cancelled" },
      });
    }

    const freedTechnicians = new Set(
      openTasks.map((t) => t.technicianId).filter((id): id is string => Boolean(id)),
    );
    for (const technicianId of freedTechnicians) {
      const open = await tx.workOrder.count({
        where: { technicianId, status: { in: ["Pending", "In Progress"] } },
      });
      await tx.technician.updateMany({
        where: { id: technicianId, status: { not: "Off Duty" } },
        data: { status: open ? "On Job" : "Available" },
      });
    }

    const label = formatUnitLabel(existing.unit?.unitNumber);

    // #11 Management notification (Admin Web + Manager Mobile push)
    const now = new Date();
    const cancelTitle = label ? `Service request cancelled for ${label}` : "Service request cancelled";
    const cancelMessage = `The resident${label ? ` of ${label}` : ""} cancelled service request ${saved.code}.`;
    const [users, managers] = await Promise.all([
      tx.user.findMany({
        where: {
          status: "Active",
          role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } },
        },
        include: { role: true },
      }),
      tx.staff.findMany({
        where: {
          status: "Active",
          ...employeeRoleWhere({ equals: "Manager", mode: "insensitive" }),
        },
        select: { id: true },
      }),
    ]);
    for (const user of users) {
      if (!rolePermissions(user.role?.permissions).includes("maintenance")) continue;
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          userId: user.id,
          requestId: saved.id,
          type: "REQUEST_CANCELLED_BY_RESIDENT",
          title: cancelTitle,
          message: cancelMessage,
          createdAt: now,
        },
      });
    }
    for (const manager of managers) {
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          staffId: manager.id,
          requestId: saved.id,
          type: "REQUEST_CANCELLED_BY_RESIDENT",
          title: cancelTitle,
          message: cancelMessage,
          createdAt: now,
        },
      });
      await tx.pushDelivery.create({
        data: {
          staffId: manager.id,
          title: cancelTitle,
          body: cancelMessage,
          data: {
            type: "REQUEST_CANCELLED_BY_RESIDENT",
            requestId: saved.id,
            requestCode: saved.code,
            status: "Cancelled",
          },
        },
      });
    }

    // #12 Assigned technician/staff notification + push delivery
    const assignedStaffIds = new Set<string>();
    for (const task of openTasks) {
      if (task.staffId) assignedStaffIds.add(task.staffId);
      for (const a of task.assignees) assignedStaffIds.add(a.staffId);
    }
    const staffTitle = label ? `Cancelled visit to ${label}` : "Cancelled visit";
    const staffMessage = `The resident cancelled request ${saved.code}. Please remove this visit from your schedule.`;
    for (const staffId of assignedStaffIds) {
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          staffId,
          requestId: saved.id,
          type: "TASK_CANCELLED",
          title: staffTitle,
          message: staffMessage,
        },
      });
      await tx.pushDelivery.create({
        data: {
          staffId,
          title: staffTitle,
          body: staffMessage,
          data: {
            type: "TASK_CANCELLED",
            requestId: saved.id,
            requestCode: saved.code,
            status: "Cancelled",
          },
        },
      });
    }

    return { updated: saved, unitLabel: label, category: existing.category };
  });

  // #13 Resident cancellation confirmation push
  const residents = await prisma.resident.findMany({
    where: { unitId, status: "Active" },
    select: { id: true },
  });
  const seenTokens = new Set<string>();
  const typePart = category ? `${category.toLowerCase()} request` : "service request";
  const pushTitle = "Cancellation confirmed";
  const pushBody = `You've cancelled your ${typePart} ${updated.code}${unitLabel ? ` for ${unitLabel}` : ""}.`;
  for (const r of residents) {
    const token = await getResidentFcmToken(r.id);
    if (!token || seenTokens.has(token)) continue;
    seenTokens.add(token);
    sendPushToResident({
      residentId: r.id,
      title: pushTitle,
      body: pushBody,
      data: {
        type: "REQUEST_STATUS_UPDATED",
        recipientRole: "resident",
        requestId: updated.id,
        status: "Cancelled",
      },
    }).catch((err) => console.error("[PushNotification] Resident cancel push failed:", err));
  }

  return NextResponse.json({
    id: updated.id,
    code: updated.code,
    status: updated.status,
  });
});
