import {mobileModuleWhere,mobileDomainWrite} from "@/lib/server/native-modules";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { dt } from "@/lib/server/format";
import { handle } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { queueRequestEmails } from "@/lib/server/request-email";
import { notifyMaintenanceSubmitted } from "@/lib/server/maintenance-email";
import { extractDeclineReason, isResidentReworkTask, serializeTask, taskStaffInclude } from "@/lib/server/service-workflow";
import { getServicePhotoUrls } from "@/lib/server/service-photos";
import { taskPhotoFlags } from "@/lib/server/task-photo-links";

export const dynamic = "force-dynamic";

/**
 * Service requests from the app. Maintenance, laundry and cleaning are all stored as
 * maintenance requests so the office handles them in one place (Maintenance page);
 * laundry and cleaning use the "Laundry" / "Cleaning" category and keep the chosen
 * service in front of the description, e.g. "[Dry Cleaning] silk items".
 */
const GROUP_CATEGORY = { laundry: "Laundry", cleaning: "Cleaning" } as const;
const MAINTENANCE_TYPES = ["Plumbing", "Electrical", "HVAC", "Appliance", "Structural", "Pest Control", "Other"];
const groups = z.enum(["maintenance", "laundry", "cleaning"]);

const SERVICE_PREFIX = /^\[([^\]]+)\]\s*/;

const categoryFilter = (group: z.infer<typeof groups>) =>
  group === "maintenance"
    ? { OR: [{ category: { notIn: Object.values(GROUP_CATEGORY) } }, { categories: { hasSome: MAINTENANCE_TYPES } }] }
    : { OR: [{ category: GROUP_CATEGORY[group] }, { categories: { has: GROUP_CATEGORY[group] } }] };

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const unitId = requireUnit(resident);
  const group = groups.parse(new URL(req.url).searchParams.get("group") ?? "maintenance");
  const [requests,tasks]=await Promise.all([mobileModuleWhere("maintenance-requests",resident),mobileModuleWhere("work-orders",resident)]);
  const rows = await prisma.maintenanceRequest.findMany({
    where: { id:requests, unitId, ...categoryFilter(group) },
    include: {
      unit: { select: { unitNumber: true } },
      workOrders: {where:{id:tasks}, include: { ...taskStaffInclude, technician: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
    },
    orderBy: { date: "desc" },
    take: 100,
  });
  const flags = await taskPhotoFlags(prisma, rows.flatMap(row => row.workOrders.map(task => task.id)));
  return NextResponse.json(
    await Promise.all(
      rows.map(async (r) => {
        const service = group === "maintenance" ? null : r.description.match(SERVICE_PREFIX)?.[1] ?? null;
        const superseded = new Set(r.workOrders.filter(task => task.status !== "Cancelled").map(task => task.followUpOfId));
        const tasks = r.workOrders.map(row => {
          const task = serializeTask(row);
          return { id: task.id, code: task.code, category: task.category, status: task.status, department: task.department,
            assignedTo: task.assignedTo === "Unassigned" ? null : task.assignedTo,
            canRequestRework: !!r.approvedAt && r.status === "Done" && row.status === "Completed" && !superseded.has(row.id) };
        });
        const photos = await getServicePhotoUrls(r.id, r.workOrders, flags);
        return {
          id: r.id,
          code: r.code,
          type: r.categories.length > 1 ? r.categories.join(", ") : service ?? r.category,
          description: r.description
            .replace(SERVICE_PREFIX, "")
            .replace(/\n?Decline reason:.*$/m, "")
            .replace(/\n?Requested by .+ via mobile app$/, "")
            .trim(),
          declineReason: extractDeclineReason(r.description),
          status: r.status,
          priority: r.priority,
          approvedAt: r.approvedAt ? dt(r.approvedAt) : null,
          categories: r.categories,
          unit: r.unit?.unitNumber ?? null,
          technician: [...new Set(tasks.filter(task => task.status !== "Cancelled").map(task => task.assignedTo).filter(Boolean))].join(", ") || null,
          tasks,
          reworkReview: r.status === "Done" && r.workOrders.some(task => task.followUpOfId && task.status === "Completed"),
          reworkInProgress: r.status === "In Progress" && r.workOrders.some(task => task.status === "In Progress" && isResidentReworkTask(task)),
          requestedAt: dt(r.date),
          doneAt: ["Done", "Completed"].includes(r.status) ? dt(r.updatedAt) : null,
          ...photos,
        };
      }),
    ),
  );
});

const body = z.object({
  group: groups,
  type: z.string().trim().min(1, "Choose a type").max(60),
  categories: z.array(z.enum(["Plumbing", "Electrical", "HVAC", "Appliance", "Structural", "Pest Control", "Other", "Laundry", "Cleaning"])).max(9).optional(),
  description: z.string().trim().min(3, "Describe what you need").max(1000),
  preferredTime: z.string().trim().max(100).optional(),
});

export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const unitId = requireUnit(resident);
  const input = body.parse(await req.json());
  const category = input.group === "maintenance" ? (MAINTENANCE_TYPES.includes(input.type) ? input.type : "Other") : GROUP_CATEGORY[input.group];
  const description = [
    input.group === "maintenance" ? input.description : `[${input.type}] ${input.description}`,
    input.preferredTime ? `Preferred time: ${input.preferredTime}` : null,
    `Requested by ${resident.name} via mobile app`,
  ]
    .filter(Boolean)
    .join("\n");

  const created = await prisma.$transaction(async (tx) => {
    const request = await tx.maintenanceRequest.create({ data: { code: await nextCode(tx, "REQ"), unitId, category, categories: [...new Set([category, ...(input.categories ?? [])])], description, status: "Pending" } });
    await mobileDomainWrite(tx,"maintenance-requests",{...resident,department:null},request,"create",["category","categories","description"]);
    await notifyMaintenanceSubmitted(tx, request, resident.unit?.unitNumber);
    if (input.group !== "maintenance") {
      await queueRequestEmails(tx, request.id);
    }
    return request;
  });
  return NextResponse.json({ id: created.id, code: created.code, status: created.status }, { status: 201 });
});
