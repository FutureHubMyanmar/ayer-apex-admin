import { customValuesSchema, displayCustomValues } from "../master-transaction-type";
import { visitorNameFromImage } from "@/lib/server/vip-recognition";
import { z } from "zod";
import { str, optStr, ref, date, optDate, optMoney } from "@/lib/server/zod";
import { money as fmtMoney, d, dt } from "@/lib/server/format";
import { formatAppTime } from "@/lib/date-time";
import type { ResourceDef, Row } from "@/lib/server/resources/types";
import { statusTimeline } from "@/lib/server/resources/timeline";
import { nextCode } from "@/lib/server/codes";
import { prepareRequest, afterRequestWrite, prepareTask, afterTaskWrite, serializeTask, taskStaffInclude } from "@/lib/server/service-workflow";
import { HttpError, MANAGER_ROLES } from "@/lib/server/session";
import { canManageServices, taskAssignedToUser } from "@/lib/service-permissions";

const priorityColor = (p: string) => (p === "High" || p === "Urgent" ? "red" : p === "Medium" ? "orange" : "blue");

export const maintenanceResources: Record<string, ResourceDef> = {
  technicians: {
    readRoles: MANAGER_ROLES,
    permission: "maintenance",
    writeRoles: MANAGER_ROLES,
    model: "technician",
    prefix: "TECH",
    schema: z.object({ name: str, specialty: str, phone: optStr, mobileStaffId: ref, status: str.default("Available") }),
    toData: async (input, tx, existing) => {
      const { mobileStaffId } = input;
      if (mobileStaffId && mobileStaffId !== existing?.mobileStaffId) {
        const account = await tx.staff.findFirst({
          where: { id: mobileStaffId, status: "Active", mobilePassword: { not: null } },
          select: { mobileTechnician: { select: { id: true } } },
        });
        if (!account) throw new HttpError(400, "Choose an active staff account with mobile access");
        if (account.mobileTechnician && account.mobileTechnician.id !== existing?.id) {
          throw new HttpError(409, "This mobile account is already linked to another technician");
        }
      }
      return input;
    },
    include: {
      workOrders: { where: { status: { in: ["Pending", "In Progress"] } }, orderBy: { date: "desc" }, take: 1 },
      _count: { select: { workOrders: true, requests: true } },
    },
    orderBy: { name: "asc" },
    label: (r) => `${r.name} (${r.specialty})`,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      specialty: r.specialty,
      phone: r.phone ?? "-",
      currentTask: r.workOrders?.[0]?.code ?? "None",
      currentTaskId: r.workOrders?.[0]?.id,
      requestCount: r._count?.requests ?? 0,
      totalJobs: r._count?.workOrders ?? 0,
      status: r.status,
    }),
  },

  "maintenance-requests": {
    permission: "maintenance",
    deleteRoles: [],
    model: "maintenanceRequest",
    where: { category: { not: "VIP-Visitor" } },
    prefix: "REQ",
    schema: z.object({
      unitId: ref,
      category: str.optional(),
      requestTypeId: ref.optional(),
      customValues: customValuesSchema.optional(),
      categories: z.array(str).max(20).default([]),
      approve: z.boolean().optional(),
      declineReason: optStr,
      description: str,
      priority: z.preprocess((value) => value ?? undefined, str.default("Medium")),
      status: z.enum(["Pending", "In Progress", "Done", "Completed", "Cancelled", "Declined", "Rework Requested"]).default("Pending"),
      date: date.default(() => new Date()),
      cost: optMoney,
    }),
    include: {
      unit: { include: { residents: { where: { status: "Active" }, orderBy: { createdAt: "asc" }, take: 1, select: { id: true, name: true, phone: true } } } },
      technician: true,
      staff: { select: { id: true, name: true, department: true, position: true } },
      workOrders: { include: { ...taskStaffInclude, technician: true }, orderBy: { createdAt: "asc" } },
    },
    writeRoles: MANAGER_ROLES,
    whereForSession: (session) => canManageServices(session) ? {} : { workOrders: { some: taskAssignedToUser(session.user.id) } },
    includeForSession: (session) => ({
      technician: canManageServices(session) ? { select: { name: true, specialty: true } } : false,
      unit: { include: { residents: {
        where: { status: "Active" }, orderBy: { createdAt: "asc" }, take: 1,
        select: canManageServices(session) ? { id: true, name: true, phone: true } : { name: true, phone: true },
      } } },
      workOrders: { where: canManageServices(session) ? {} : taskAssignedToUser(session.user.id), include: { ...taskStaffInclude, technician: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    }),
    toData: prepareRequest,
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    label: (r) => r.code,
    serialize: (r, ctx) => ({
      code: r.code,
      visitorName: r.category === "VIP-Visitor" ? r.description?.match(/VIP:\s*([^·\n]+)/i)?.[1]?.trim() || visitorNameFromImage(r.visitorImage?.fileName, r.vipIdentity?.displayName) : undefined,
      imageFileName: r.visitorImage?.fileName ?? null,
      host: r.vipVisitor?.host ?? null,
      // Work orders are scoped to the viewer and ordered oldest first.
      destination: r.category === "VIP-Visitor" ? r.workOrders?.at(-1)?.location?.trim() || null : undefined,
      unit: r.unit?.unitNumber ?? (r.category === "VIP-Visitor" ? "Condo" : "-"),
      resident: r.unit?.residents?.[0]?.name ?? "-",
      currentResidentId: r.unit?.residents?.[0]?.id,
      residentName: r.unit?.residents?.[0]?.name ?? "-",
      residentPhone: r.unit?.residents?.[0]?.phone ?? "-",
      assignedTechnician: r.technician ? `${r.technician.name} (${r.technician.specialty})` : "Unassigned",
      history: [
        { title: "Request submitted", date: dt(r.createdAt), description: r.description, status: "completed" },
        ...(r.category !== "VIP-Visitor" && r.approvedAt ? [{ title: "Request approved", date: dt(r.approvedAt), description: "Service tasks created as Pending", status: "completed" }] : []),
        ...(r.workOrders ?? []).map((task: any) => ({ title: task.code + " | " + task.status, date: dt(task.createdAt), description: task.task + " | " + serializeTask(task).assignedTo + (task.complaintReason ? " | " + task.complaintReason : ""), status: ["Completed", "Cancelled"].includes(task.status) ? "completed" : "active" })),
      ],
      customFields: displayCustomValues(r.customValues),
      approvedAt: r.category !== "VIP-Visitor" && r.approvedAt ? dt(r.approvedAt) : null,
      wasPickedUp: r.wasPickedUp,
      categories: r.categories?.length ? r.categories : [r.category],
      tasks: (r.workOrders ?? []).map(serializeTask),
      taskCount: r.workOrders?.length ?? 0,
      category: r.category === "VIP-Visitor" ? r.category : r.categories?.length ? r.categories.join(", ") : r.category,
      description: r.description,
      priority: r.priority,
      status: r.status,
      date: d(r.date),
      requestDateTime: r.date ? formatAppTime(r.vipVisitor?.registeredAt ?? r.date, "YYYY-MM-DD HH:mm:ss") : "-",
      technician: r.technician?.name ?? "Unassigned",
      assignedStaff: [...new Set((r.workOrders ?? []).map((t: any) => serializeTask(t).assignedTo).filter((name: string) => name !== "Unassigned"))].join(", ") || "Unassigned",
      staffId: r.staffId ?? null,
      cost: r.cost != null ? fmtMoney(r.cost, ctx) : "-",
      color: priorityColor(r.priority),
    }),
    afterWrite: afterRequestWrite,
  },

  "work-orders": {
    permission: "maintenance",
    model: "workOrder",
    where: { parkingId: null },
    prefix: "WO",
    writeRoles: MANAGER_ROLES,
    deleteRoles: [],
    whereForSession: (session) => canManageServices(session) ? {} : taskAssignedToUser(session.user.id),
    schema: z.object({
      requestId: ref, task: str, location: str, category: str.default("Other"),
      department: optStr, staffId: ref, staffIds: z.array(str).max(50).optional(), technicianId: ref, followUpOfId: ref, complaintReason: optStr,
      priority: z.enum(["Low", "Medium", "High", "Urgent"]).default("Medium"),
      date: date.default(() => new Date()),
      status: z.enum(["Pending", "In Progress", "Done", "Completed", "Cancelled"]).default("Pending"),
      cost: optMoney,
    }),
    include: { technician: true, ...taskStaffInclude, request: true, vip: { select: { code: true } }, followUpOf: true },
    toData: prepareTask,
    orderBy: { date: "desc" },
    label: (r) => r.code + " " + r.task,
    serialize: (r, ctx) => ({ ...serializeTask(r), cost: r.cost != null ? fmtMoney(r.cost, ctx) : "-" }),
    afterWrite: afterTaskWrite,
  },

  "preventive-tasks": {
    readRoles: MANAGER_ROLES,
    permission: "maintenance",
    writeRoles: MANAGER_ROLES,
    model: "preventiveTask",
    prefix: "PM",
    schema: z.object({
      equipment: str,
      location: str,
      frequency: str,
      nextDue: date,
      lastService: optDate,
      assignedTo: optStr,
      checklist: z.array(z.string()).default([]),
      status: str.default("Scheduled"),
      notes: optStr,
    }),
    orderBy: { nextDue: "asc" },
    label: (r) => r.equipment,
    serialize: (r) => ({
      code: r.code,
      equipment: r.equipment,
      location: r.location,
      frequency: r.frequency,
      nextDue: d(r.nextDue),
      lastService: d(r.lastService),
      assignedTechnician: r.assignedTo ?? "-",
      description: r.notes ?? "",
      notes: r.notes ?? "",
      checklist: r.checklist ?? [],
      status: r.status,
      history: [
        { title: "Schedule Created", date: d(r.createdAt), description: `${r.frequency} maintenance plan`, status: "completed" },
        ...(r.lastService ? [{ title: "Last Service", date: d(r.lastService), description: r.assignedTo ? `Completed by ${r.assignedTo}` : "Service completed", status: "completed" }] : []),
        { title: "Upcoming Service", date: d(r.nextDue), description: r.status, status: r.status === "Completed" ? "completed" : "active" },
      ],
    }),
  },

  complaints: {
    readRoles: MANAGER_ROLES,
    permission: "maintenance",
    writeRoles: MANAGER_ROLES,
    model: "complaint",
    prefix: "CMP",
    schema: z.object({
      residentId: ref,
      unitId: ref,
      subject: str,
      description: optStr,
      date: date.default(() => new Date()),
      status: str.default("Pending"),
      response: optStr,
    }),
    include: { resident: { include: { unit: true } }, unit: true },
    orderBy: { date: "desc" },
    label: (r) => `${r.code} ${r.subject}`,
    toData: async (input, tx, existing) => {
      if (input.response !== undefined && input.response !== existing?.response) input.respondedAt = input.response ? new Date() : null;
      if (input.residentId && !input.unitId) {
        const resident = await tx.resident.findUnique({ where: { id: input.residentId } });
        if (resident?.unitId) input.unitId = resident.unitId;
      }
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      resident: r.resident?.name ?? "-",
      residentUnitId: r.resident?.unitId,
      residentName: r.resident?.name ?? "-",
      residentPhone: r.resident?.phone ?? "-",
      history: statusTimeline(
        r,
        [
          ["Pending", "Complaint Filed", "Complaint submitted"],
          ["In Progress", "Investigation Started", "Management is handling the complaint"],
          ["Resolved", "Resolved", "Complaint resolved"],
          ["Closed", "Closed", "Complaint closed"],
        ],
        ["Resolved", "Closed"]
      ),
      unit: r.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-",
      subject: r.subject,
      description: r.description ?? "",
      response: r.response ?? "",
      respondedAt: r.respondedAt ? dt(r.respondedAt) : "",
      date: d(r.date),
      status: r.status,
    }),
  },
};
