import { z } from "zod";
import { str, optStr, ref, date, optDate, optMoney } from "@/lib/server/zod";
import { money as fmtMoney, d, dt } from "@/lib/server/format";
import type { ResourceDef } from "./types";
import { statusTimeline } from "./timeline";
import { nextCode } from "@/lib/server/codes";
import { HttpError, MANAGER_ROLES } from "@/lib/server/session";

const priorityColor = (p: string) => (p === "High" || p === "Urgent" ? "red" : p === "Medium" ? "orange" : "blue");

export const maintenanceResources: Record<string, ResourceDef> = {
  technicians: {
    model: "technician",
    prefix: "TECH",
    schema: z.object({ name: str, specialty: str, phone: optStr, status: str.default("Available") }),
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
      totalJobs: (r._count?.workOrders ?? 0) + (r._count?.requests ?? 0),
      status: r.status,
    }),
  },

  "maintenance-requests": {
    model: "maintenanceRequest",
    prefix: "REQ",
    schema: z.object({
      unitId: ref,
      technicianId: ref,
      staffId: ref,
      category: str,
      description: str,
      priority: str.default("Medium"),
      status: str.default("Pending"),
      date: date.default(() => new Date()),
      cost: optMoney,
    }),
    include: {
      unit: { include: { residents: { where: { status: "Active" }, take: 1 } } },
      technician: true,
      staff: true,
    },
    writeRoles: MANAGER_ROLES,
    whereForSession: (session) => session.user.role === "Staff" ? { staff: { userId: session.user.id } } : {},
    toData: async (input, tx) => {
      if (input.staffId) {
        const staff = await tx.staff.findUnique({ where: { id: input.staffId }, include: { user: { include: { role: true } } } });
        if (!staff || staff.status !== "Active" || !staff.userId || staff.user?.role?.name !== "Staff") {
          throw new HttpError(400, "Assigned staff must be Active and linked to an Active Staff user account");
        }
      }
      return input;
    },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    serialize: (r, ctx) => ({
      code: r.code,
      unit: r.unit?.unitNumber ?? "-",
      resident: r.unit?.residents?.[0]?.name ?? "-",
      residentName: r.unit?.residents?.[0]?.name ?? "-",
      residentPhone: r.unit?.residents?.[0]?.phone ?? "-",
      assignedTechnician: r.technician ? `${r.technician.name} (${r.technician.specialty})` : "Unassigned",
      history: statusTimeline(
        r,
        [
          ["Pending", "Request Submitted", "Request created"],
          ["Open", "Ticket Approved", "Ticket reviewed and approved"],
          ["In Progress", "Work Started", r.technician ? `${r.technician.name} is working on this request` : "Work in progress"],
          ["Completed", "Completed", "Work completed"],
        ],
        ["Completed", "Cancelled"]
      ),
      category: r.category,
      description: r.description,
      priority: r.priority,
      status: r.status,
      date: d(r.date),
      technician: r.technician?.name ?? "Unassigned",
      assignedStaff: r.staff?.name ?? "Unassigned",
      staffId: r.staffId ?? null,
      cost: r.cost != null ? fmtMoney(r.cost, ctx) : "-",
      color: priorityColor(r.priority),
    }),
    afterWrite: async (tx, record, before) => {
      const staffId = record?.staffId;
      if (!staffId || staffId === before?.staffId) return;
      const staff = await tx.staff.findUnique({ where: { id: staffId } });
      if (!staff?.userId) return;
      const requestCode = record?.code ?? "Maintenance request";
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          userId: staff.userId,
          requestId: record.id,
          title: "New maintenance request assigned",
          message: `${requestCode} has been assigned to you.`,
          type: "REQUEST_ASSIGNED",
        },
      });
    },
  },

  "work-orders": {
    model: "workOrder",
    prefix: "WO",
    schema: z.object({
      task: str,
      location: str,
      priority: str.default("Medium"),
      date: date.default(() => new Date()),
      status: str.default("Pending"),
      technicianId: ref,
      cost: optMoney,
    }),
    include: { technician: true },
    orderBy: { date: "desc" },
    label: (r) => `${r.code} ${r.task}`,
    serialize: (r, ctx) => ({
      code: r.code,
      task: r.task,
      location: r.location,
      priority: r.priority,
      date: d(r.date),
      status: r.status,
      technician: r.technician?.name ?? "Unassigned",
      cost: r.cost != null ? fmtMoney(r.cost, ctx) : "-",
    }),
    afterWrite: async (tx, current, before) => {
      // Technician availability follows their open work orders
      const record = current ?? before;
      if (!record?.technicianId) return;
      const open = await tx.workOrder.count({
        where: { technicianId: record.technicianId, status: { in: ["Pending", "In Progress"] } },
      });
      const tech = await tx.technician.findUnique({ where: { id: record.technicianId } });
      if (tech && tech.status !== "Off Duty") {
        await tx.technician.update({ where: { id: tech.id }, data: { status: open > 0 ? "On Job" : "Available" } });
      }
    },
  },

  "preventive-tasks": {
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
