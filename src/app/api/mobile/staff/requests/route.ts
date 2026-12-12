import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { d, dt } from "@/lib/server/format";
import { handle } from "@/lib/server/session";
import { serializeTask, taskAssignedTo, taskStaffInclude, updateStaffTask } from "@/lib/server/service-workflow";
import { requireServiceStaff } from "@/lib/server/mobile-auth";
import { sendPushToResident } from "@/lib/server/push-notification";
import { nextCode } from "@/lib/server/codes";
import { rolePermissions } from "@/lib/service-permissions";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const { staff } = await requireServiceStaff(req);
  const url = new URL(req.url);
  const statusParam = url.searchParams.get("status");
  const categoryParam = url.searchParams.get("category");
  const searchParam = url.searchParams.get("search")?.trim().toLowerCase();
  const dateParam = url.searchParams.get("date"); // "today", "all", or "YYYY-MM-DD"
  const allParam = url.searchParams.get("all");

  const whereClause: Prisma.WorkOrderWhereInput = taskAssignedTo(staff.id);

  // Status Filter: "All", "Pending", "In Progress", "Completed"
  if (statusParam && statusParam !== "All") {
    whereClause.status = statusParam;
  }

  // Category Filter: "Plumbing", "Electrical", "HVAC", "Air Conditioning", "Cleaning", etc.
  if (categoryParam && categoryParam !== "All") {
    whereClause.category = categoryParam;
  }

  // Date Filter: Defaults to "Today only" unless explicitly requested "all"
  const isAllDates = allParam === "true" || dateParam === "all";
  if (!isAllDates) {
    const targetDate = (dateParam && dateParam !== "today") ? dayjs(dateParam) : dayjs();
    const startOfDay = targetDate.startOf("day").toDate();
    const endOfDay = targetDate.endOf("day").toDate();

    whereClause.AND = [{ OR: [
      { date: { gte: startOfDay, lte: endOfDay } },
      { createdAt: { gte: startOfDay, lte: endOfDay } },
    ] }];
  }

  const rows = await prisma.workOrder.findMany({
    where: whereClause,
    include: { 
      request: { 
        include: { 
          unit: { 
            include: { 
              building: true, 
              floor: true,
              residents: { where: { status: "Active" }, take: 1 },
            } 
          } 
        } 
      }, 
      technician: true,
      ...taskStaffInclude,
    },
    orderBy: { date: "desc" },
    take: 100,
  });

  const formatted = rows.map((r) => {
    const assignment = serializeTask(r);
    const buildingName = r.request?.unit?.building?.name;
    const unitNumber = r.request?.unit?.unitNumber;
    const displayTitle = buildingName && unitNumber 
      ? `${buildingName} - Unit ${unitNumber}` 
      : (unitNumber ? `Unit ${unitNumber}` : r.location);
    const activeResident = r.request?.unit?.residents?.[0];

    return {
      id: r.id,
      code: r.code,
      title: displayTitle,
      unit: displayTitle,
      building: buildingName ?? null,
      floor: r.request?.unit?.floor?.name ?? null,
      location: r.location,
      category: r.category,
      task: r.task,
      description: r.request?.description || r.task,
      issue: r.request?.description || r.task,
      requestId: r.requestId,
      requestCode: r.request?.code ?? null,
      department: r.department,
      staffIds: assignment.staffIds,
      assignedStaff: assignment.assignedStaff,
      assignedStaffMembers: assignment.assignedStaffMembers,
      assignedTo: assignment.assignedTo,
      complaintReason: r.complaintReason,
      priority: r.priority,
      status: r.status,
      technician: r.technician?.name ?? null,
      residentName: activeResident?.name ?? null,
      residentPhone: activeResident?.phone ?? null,
      date: d(r.date),
      requestedAt: dt(r.date),
      updatedAt: dt(r.updatedAt),
    };
  });

  const filtered = searchParam
    ? formatted.filter(item => 
        item.title.toLowerCase().includes(searchParam) ||
        item.description.toLowerCase().includes(searchParam) ||
        item.category.toLowerCase().includes(searchParam) ||
        item.code.toLowerCase().includes(searchParam) ||
        (item.requestCode && item.requestCode.toLowerCase().includes(searchParam))
      )
    : formatted;

  return NextResponse.json(filtered);
});

const statusBody = z.object({
  id: z.string().min(1),
  status: z.preprocess(
    (v) => (v === "Done" || v === "done" ? "Completed" : v),
    z.enum(["Pending", "In Progress", "Completed"])
  ),
  resolutionNote: z.string().optional().nullable(),
  materials: z.array(z.any()).optional().nullable(),
});

export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireServiceStaff(req);
  const input = statusBody.parse(await req.json());
  const updated = await prisma.$transaction(async (tx) => {
    const previous = await tx.workOrder.findFirst({ where: { id: input.id, ...taskAssignedTo(staff.id) }, select: { status: true } });
    const task = await updateStaffTask(tx, staff.id, input.id, input.status);
    if (input.resolutionNote) {
      await tx.workOrder.update({
        where: { id: input.id },
        data: { complaintReason: input.resolutionNote },
      });
    }
    if (previous && previous.status !== task.status && ["In Progress", "Completed"].includes(task.status) && task.requestId) {
      const request = await tx.maintenanceRequest.findUnique({ where: { id: task.requestId }, select: { code: true, status: true } });
      const users = await tx.user.findMany({ where: { status: "Active", role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } } }, include: { role: true } });
      for (const user of users) {
        if (!rolePermissions(user.role?.permissions).includes("maintenance")) continue;
        const completed = task.status === "Completed";
        await tx.notification.create({ data: {
          code: await nextCode(tx, "NOT"), userId: user.id, requestId: task.requestId,
          type: completed ? "TASK_COMPLETED" : "TASK_IN_PROGRESS", title: completed ? "Service task completed" : "Service task in progress",
          message: completed ? `${task.code} for ${request?.code ?? "request"} was completed by ${staff.name}.${request?.status === "Completed" ? " Request completed." : " Other tasks may still be open."}` : `${task.code} for ${request?.code ?? "request"} was accepted by ${staff.name} and is in progress.`,
        } });
      }
    }
    return task;
  });

  if (updated.requestId) {
    const reqRecord = await prisma.maintenanceRequest.findUnique({
      where: { id: updated.requestId },
      include: {
        unit: {
          include: {
            residents: { where: { status: "Active" }, select: { id: true } },
          },
        },
      },
    });

    const isCompleted = updated.status === "Completed";
    const pushTitle = isCompleted
      ? "Service Request Completed"
      : `Request Update (${updated.status})`;
    const pushBody = isCompleted
      ? `${updated.code}: ${updated.task} has been completed.`
      : `${updated.code}: ${updated.task} is now ${updated.status}`;

    const residents = reqRecord?.unit?.residents ?? [];
    for (const r of residents) {
      sendPushToResident({
        residentId: r.id,
        title: pushTitle,
        body: pushBody,
        data: {
          type: "REQUEST_STATUS_UPDATED",
          recipientRole: "resident",
          requestId: updated.requestId,
          workOrderId: updated.id,
          status: updated.status,
        },
      }).catch((err) => console.error("[PushNotification] Resident push failed:", err));
    }
  }

  return NextResponse.json({ id: updated.id, code: updated.code, status: updated.status, updatedAt: dt(updated.updatedAt) });
});

// Mobile clients may use POST for status actions. Keep PATCH supported for compatibility.
export const POST = PATCH;
