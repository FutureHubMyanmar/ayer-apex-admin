import {staffModuleActor} from "@/lib/server/mobile-auth";
import {mobileRecordViews,mobileModuleWhere,mobileDomainWrite} from "@/lib/server/native-modules";
import { employeeRoleWhere } from "@/lib/server/employee-role";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { taskPhotoLinks, taskPhotoFlags } from "@/lib/server/task-photo-links";
import { readTaskUpdate } from "@/lib/server/task-photos";
import { z } from "zod";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { d, dt } from "@/lib/server/format";
import { handle, HttpError } from "@/lib/server/session";
import { completedFollowUpForReview, isResidentReworkTask, reworkReviewNotificationId, saveReworkStartNotification, serializeTask, taskAssignedTo, taskStaffInclude, updateStaffTask } from "@/lib/server/service-workflow";
import { isVipStaff } from "@/lib/server/vip-visit";
import { requireServiceStaff } from "@/lib/server/mobile-auth";
import { getResidentFcmToken, sendPushToResident } from "@/lib/server/push-notification";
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

  const whereClause: Prisma.WorkOrderWhereInput = { ...taskAssignedTo(staff.id), parkingId: null };

  const actor=staffModuleActor(staff);
  const [tasks,requests]=await Promise.all([mobileModuleWhere("work-orders",actor,prisma,[]),mobileModuleWhere("maintenance-requests",actor,prisma,["unit-id","description"])]);
  if(tasks) whereClause.id=tasks;
  if(requests) whereClause.AND=[{OR:[{requestId:null},{requestId:requests}]}];
  if (!isVipStaff(staff)) whereClause.vipId = null;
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
      vip: { select: { code: true, description: true } },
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

  const flags = await taskPhotoFlags(prisma, rows.map(row => row.id));
  const view=await mobileRecordViews("work-orders",actor,rows);
  if(view && ((categoryParam && !view.readable.has("category")) || (dateParam && dateParam!=="all" && !view.readable.has("date")))) throw new HttpError(403,"Filter field is restricted");
  const formatted = rows.filter(r=>!view || view.values.has(r.id)).map((r) => {
    const assignment = serializeTask(r);
    const buildingName = r.request?.unit?.building?.name;
    const unitNumber = r.request?.unit?.unitNumber;
    const displayTitle = buildingName && unitNumber 
      ? `${buildingName} - Unit ${unitNumber}` 
      : (unitNumber ? `Unit ${unitNumber}` : r.location);
    const activeResident = r.request?.unit?.residents?.[0];

    const card = {
      id: r.id,
      ...taskPhotoLinks(r.id, flags.get(r.id)),
      code: r.code,
      title: displayTitle,
      unit: displayTitle,
      building: buildingName ?? null,
      floor: r.request?.unit?.floor?.name ?? null,
      location: r.location,
      category: r.category,
      task: r.task,
      description: r.vip?.description ?? (r.request?.description || r.task),
      issue: r.vip?.description ?? (r.request?.description || r.task),
      requestId: r.vipId ?? r.requestId,
      requestCode: r.vip?.code ?? r.request?.code ?? null,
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
    if(!view)return card;
    const dependencies:Record<string,string[]>={
      title:["location","request-id"],unit:["request-id","location"],building:["request-id"],floor:["request-id"],
      location:["location"],category:["category"],task:["task"],description:["request-id","task"],issue:["request-id","task"],
      requestId:["request-id"],requestCode:["request-id"],department:["department"],staffIds:["staff-ids"],
      assignedStaff:["staff-ids"],assignedStaffMembers:["staff-ids"],assignedTo:["staff-ids","technician-id"],
      complaintReason:["complaint-reason"],priority:["priority"],technician:["technician-id"],
      residentName:["request-id"],residentPhone:["request-id"],date:["date"],requestedAt:["date"],
    };
    const projected:Partial<typeof card>&{values?:Record<string,string|number>}={...card,values:view.values.get(r.id)};
    for(const [key,needs] of Object.entries(dependencies)) if(needs.some(k=>!view.readable.has(k))) delete projected[key as keyof typeof card];
    return projected;
  });

  const filtered = searchParam
    ? formatted.filter(item => 
        (item.title??"").toLowerCase().includes(searchParam) ||
        (item.description??"").toLowerCase().includes(searchParam) ||
        (item.category??"").toLowerCase().includes(searchParam) ||
        (item.code??"").toLowerCase().includes(searchParam) ||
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
  const { body, photos } = await readTaskUpdate(req);
  const input = statusBody.parse(body);
  const { task: updated, previousStatus, links, isReworkStart, reworkStart } = await prisma.$transaction(async (tx) => {
    const previous = await tx.workOrder.findFirst({ where: { id: input.id, ...taskAssignedTo(staff.id) }, include:{assignees:{select:{staffId:true}}} });
    if(!previous) throw new HttpError(404,"Assigned task not found");
    const actor=staffModuleActor(staff);
    const requestScope=await mobileModuleWhere("maintenance-requests",actor,tx);
    if(requestScope && previous.requestId && !requestScope.in.includes(previous.requestId)) throw new HttpError(403,"Request access denied");
    const patch=await mobileDomainWrite(tx,"work-orders",actor,previous,previous.status===input.status?"edit":"transition",input.resolutionNote?["complaint-reason"]:[],input.status);
    if (!isVipStaff(staff) && await tx.workOrder.count({ where: { id: input.id, vipId: { not: null } } })) throw new HttpError(403, "VIP access required");
    const task = await updateStaffTask(tx, staff.id, input.id, input.status,undefined,patch);
    const isReworkStart = previous?.status === "Pending" && task.status === "In Progress" && isResidentReworkTask(task);
    let reworkStart: Awaited<ReturnType<typeof saveReworkStartNotification>> = null;
    for (const { stage, data } of photos) {
      if (stage === "before_image") {
        await tx.$executeRaw`UPDATE "WorkOrder" SET "startPhoto" = ${data} WHERE id = ${task.id}`;
      } else {
        await tx.$executeRaw`UPDATE "WorkOrder" SET "completionPhoto" = ${data} WHERE id = ${task.id}`;
      }
    }
    const saved = (await taskPhotoFlags(tx, [task.id])).get(task.id);
    if (input.resolutionNote) {
      await tx.workOrder.update({
        where: { id: input.id },
        data: { complaintReason: task.followUpOfId && task.complaintReason
          ? `${task.complaintReason}\nResolution: ${input.resolutionNote}`
          : input.resolutionNote },
      });
    }
    if (previous && previous.status !== task.status && ["In Progress", "Completed"].includes(task.status) && task.requestId) {
      const request = await tx.maintenanceRequest.findUnique({
        where: { id: task.requestId },
        select: { code: true, status: true, unitId: true, unit: { select: { unitNumber: true } } },
      });
      if (isReworkStart && request?.unitId) {
        reworkStart = await saveReworkStartNotification(tx, task.id, task.requestId, request.code);
      }
      const rawUnit = request?.unit?.unitNumber?.trim();
      const unitLabel = rawUnit
        ? (/^(unit|room)\b/i.test(rawUnit) ? rawUnit : `Unit #${rawUnit}`)
        : "";
      const completed = task.status === "Completed";
      const awaitingResident = completed && request?.status === "Done";
      const title = awaitingResident
        ? (unitLabel ? `Resident approval pending for ${unitLabel}` : "Resident approval pending")
        : completed
          ? "Service task completed"
          : (unitLabel ? `Work started in ${unitLabel}` : "Service task in progress");
      const message = awaitingResident
        ? `The technician marked ${request?.code ?? task.code} as Done. The request remains open until the resident approves the work.`
        : completed
          ? `${task.code} for ${request?.code ?? "request"} was completed by ${staff.name}.${request?.status === "Completed" ? " Request completed." : " Other tasks may still be open."}`
          : `The technician has started work on service request ${request?.code ?? task.code}${unitLabel ? ` for ${unitLabel}` : ""}.`;
      const notifType = completed ? "TASK_COMPLETED" : "TASK_IN_PROGRESS";
      const now = new Date();
      const [users, managerStaff] = await Promise.all([
        tx.user.findMany({ where: { status: "Active", role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } } }, include: { role: true } }),
        tx.staff.findMany({ where: { status: "Active", ...employeeRoleWhere({ in: ["Manager"], mode: "insensitive" }) }, select: { id: true } }),
      ]);
      for (const user of users) {
        if (!rolePermissions(user.role?.permissions).includes("maintenance")) continue;
        await tx.notification.create({ data: {
          code: await nextCode(tx, "NOT"), userId: user.id, requestId: task.requestId,
          type: notifType, title, message, createdAt: now,
        } });
      }
      for (const person of managerStaff) {
        if (person.id === staff.id) continue;
        await tx.notification.create({ data: {
          code: await nextCode(tx, "NOT"), staffId: person.id, requestId: task.requestId,
          type: notifType, title, message, createdAt: now,
        } });
        await tx.pushDelivery.create({ data: {
          staffId: person.id, title, body: message,
          data: { type: notifType, taskId: task.id, taskCode: task.code, requestId: task.requestId, status: task.status },
        } });
      }
    }
    return { task, links: taskPhotoLinks(task.id, saved), previousStatus: previous?.status ?? null, isReworkStart, reworkStart };
  });

  if (updated.requestId && previousStatus !== updated.status && ["In Progress", "Completed"].includes(updated.status) && (!isReworkStart || reworkStart)) {
    const reqRecord = await prisma.maintenanceRequest.findUnique({
      where: { id: updated.requestId },
      include: {
        workOrders: completedFollowUpForReview,
        unit: {
          include: {
            residents: { where: { status: "Active" }, select: { id: true } },
          },
        },
      },
    });

    const rawUnit = reqRecord?.unit?.unitNumber?.trim();
    const unitLabel = rawUnit
      ? (/^(unit|room)\b/i.test(rawUnit) ? rawUnit : `Unit #${rawUnit}`)
      : "";
    const isCompleted = updated.status === "Completed";
    const pushStatus = isCompleted && reqRecord?.status === "Done" ? "Done" : updated.status;
    const reviewTask = pushStatus === "Done" ? reqRecord?.workOrders[0] : undefined;
    const pushTitle = pushStatus === "Done"
      ? (reviewTask ? "Please check the rework" : unitLabel ? `Please check the work in ${unitLabel}` : "Please check the work")
      : isCompleted
        ? "Service Request Completed"
        : (unitLabel ? `Work has started in ${unitLabel}` : `Request Update (${updated.status})`);
    const pushBody = pushStatus === "Done"
      ? `Please review the work for ${reqRecord?.code ?? updated.code}. Select Complete if you're satisfied, or Request Rework if something still needs attention.`
      : isCompleted
        ? `${updated.code}: ${updated.task} has been completed.`
        : `The technician has started work on your ${reqRecord?.category ? `${reqRecord.category.toLowerCase()} request` : "service request"}. We'll let you know when it's ready for review.`;

    const residents = reqRecord?.unit?.residents ?? [];
    const seenTokens = new Set<string>();
    for (const r of residents) {
      const token = await getResidentFcmToken(r.id);
      if (!token || seenTokens.has(token)) continue;
      seenTokens.add(token);
      sendPushToResident({
        residentId: r.id,
        title: reworkStart?.title ?? pushTitle,
        body: reworkStart?.message ?? pushBody,
        data: {
          type: "REQUEST_STATUS_UPDATED",
          recipientRole: "resident",
          requestId: updated.requestId,
          workOrderId: updated.id,
          status: pushStatus,
          ...(reworkStart ? { notificationId: reworkStart.id }
            : reviewTask ? { notificationId: reworkReviewNotificationId(reviewTask.id) } : {}),
        },
      }).catch((err) => console.error("[PushNotification] Resident push failed:", err));
    }
  }

  return NextResponse.json({ ...links, id: updated.id, code: updated.code, status: updated.status, updatedAt: dt(updated.updatedAt) });
});

// Mobile clients may use POST for status actions. Keep PATCH supported for compatibility.
export const POST = PATCH;
