import { z } from "zod";
import { hash } from "bcryptjs";
import { str, optStr, ref, date, optDate, optInt } from "@/lib/server/zod";
import { d } from "@/lib/server/format";
import { nextCode } from "../codes";
import { HttpError } from "../session";
import type { ResourceDef, Tx } from "./types";
import { residentQrEnabled, syncResidentDoor } from "../hikcentral/resident-door";
import { canManageHikCentral } from "../hikcentral-access";

const residentInclude = {
  unit: { include: { building: true, floor: { select: { building: { select: { name: true } } } } } },
  residentType: true,
  role: { select: { name: true } },
  _count: { select: { family: true } },
};

async function defaultResidentRoleId(tx: Tx) {
  const where = { name: "Resident" };
  const select = { id: true, status: true };
  let role = await tx.role.findUnique({ where, select });
  if (!role) {
    await tx.role.createMany({
      data: [{ ...where, code: await nextCode(tx, "ROL"), permissions: [] }],
      skipDuplicates: true,
    });
    role = await tx.role.findUniqueOrThrow({ where, select });
  }
  if (role.status !== "Active") throw new HttpError(409, "Activate the Resident role before creating a resident.");
  return role.id;
}

/** A unit is Occupied while it has at least one active resident. */
export async function syncUnitOccupancy(tx: Tx, unitId?: string | null) {
  if (!unitId) return;
  const unit = await tx.unit.findUnique({ where: { id: unitId } });
  if (!unit || unit.status === "Maintenance" || unit.status === "Reserved") return;
  const active = await tx.resident.count({ where: { unitId, status: "Active" } });
  const status = active > 0 ? "Occupied" : "Available";
  if (unit.status !== status) await tx.unit.update({ where: { id: unitId }, data: { status } });
}

export const residentResources: Record<string, ResourceDef> = {
  residents: {
    model: "resident",
    prefix: "RES",
    schema: z.object({
      name: str,
      unitId: ref,
      residentTypeId: ref,
      phone: optStr,
      email: optStr.pipe(z.string().email("Invalid email").nullable()),
      nrc: optStr,
      moveInDate: optDate,
      moveOutDate: optDate,
      status: str.default("Active"),
      /** Mobile-app password; blank keeps the current one */
      appPassword: z.string().min(6, "At least 6 characters").optional().or(z.literal("")),
      /** Turns off mobile-app access */
      revokeApp: z.coerce.boolean().optional(),
    }),
    hidden: ["appPassword", "doorCredential"],
    include: residentInclude,
    includeForSession: session => residentQrEnabled() && canManageHikCentral(session)
      ? { ...residentInclude, doorCredential: { select: { status: true } } } : residentInclude,
    orderBy: { name: "asc" },
    label: (r) => (r.unit ? `${r.name} (${r.unit.unitNumber})` : r.name),
    toData: async (input, tx, existing) => {
      const { appPassword, revokeApp, ...rest } = input;
      if (!existing) rest.roleId = await defaultResidentRoleId(tx);
      if (revokeApp) return { ...rest, appPassword: null };
      if (appPassword) return { ...rest, appPassword: await hash(appPassword, 10) };
      return rest;
    },
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      unit: r.unit?.unitNumber ?? "-",
      building: r.unit?.building?.name ?? r.unit?.floor?.building?.name ?? "-",
      phone: r.phone ?? "-",
      email: r.email ?? "-",
      nrc: r.nrc ?? "-",
      type: r.residentType?.name ?? "-",
      accountRole: r.role?.name ?? "-",
      residentType: r.residentType?.name ?? "-",
      moveInDate: d(r.moveInDate),
      moveOutDate: d(r.moveOutDate),
      familyCount: r._count?.family ?? 0,
      qrStatus: r.doorCredential?.status,
      appAccess: r.appPassword ? "Enabled" : "Not set",
      lastAppLogin: r.lastAppLogin ? d(r.lastAppLogin) : "-",
      status: r.status,
      color: r.residentType?.name === "Owner" ? "blue" : "teal",
    }),
    afterWrite: async (tx, record, before) => {
      if (record && residentQrEnabled()) {
        const registering = !before || before.status !== "Active" || !before.unitId;
        await syncResidentDoor(tx, await tx.resident.findUniqueOrThrow({ where: { id: record.id } }), registering);
      }
      await syncUnitOccupancy(tx, record?.unitId);
      if (before?.unitId && before.unitId !== record?.unitId) await syncUnitOccupancy(tx, before.unitId);
    },
  },

  "family-members": {
    model: "familyMember",
    prefix: "FAM",
    schema: z.object({
      name: str,
      relation: str,
      residentId: str,
      age: optInt,
      phone: optStr,
      status: z.preprocess((value) => value ?? undefined, str.default("Active")),
    }),
    include: { resident: { select: { name: true, unitId: true, unit: { select: { unitNumber: true } } } } },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      relation: r.relation,
      primaryResident: r.resident?.name ?? "-",
      unitId: r.resident?.unitId ?? null,
      unit: r.resident?.unit?.unitNumber ?? "-",
      age: r.age ?? "-",
      phone: r.phone ?? "-",
      status: r.status,
    }),
  },

  "move-requests": {
    model: "moveRequest",
    prefix: "MV",
    schema: z.object({
      type: z.enum(["Move In", "Move Out"]),
      residentName: str,
      phone: optStr,
      unitId: ref,
      date,
      remark: optStr,
      status: z.preprocess((value) => value ?? undefined, str.default("Pending")),
    }),
    include: { unit: true },
    orderBy: { date: "desc" },
    label: (r) => `${r.code} ${r.residentName}`,
    serialize: (r) => ({
      code: r.code,
      type: r.type,
      residentName: r.residentName,
      phone: r.phone ?? "-",
      unit: r.unit?.unitNumber ?? "-",
      date: d(r.date),
      remark: r.remark ?? "",
      status: r.status,
    }),
    afterWrite: async (tx, record, before) => {
      // When a move request is completed, reflect it on the resident directory
      if (!record || record.status !== "Completed" || before?.status === "Completed" || !record.unitId) return;
      if (record.type === "Move In") {
        const exists = await tx.resident.findFirst({ where: { name: record.residentName, unitId: record.unitId } });
        if (!exists) {
          const created = await tx.resident.create({
            data: {
              roleId: await defaultResidentRoleId(tx),
              code: await nextCode(tx, "RES"),
              name: record.residentName,
              phone: record.phone,
              unitId: record.unitId,
              moveInDate: record.date,
            },
          });
          await syncResidentDoor(tx, created);
        } else {
          const updated = await tx.resident.update({ where: { id: exists.id }, data: { status: "Active", moveInDate: record.date, moveOutDate: null } });
          await syncResidentDoor(tx, updated);
        }
      } else {
        const moved = await tx.resident.findMany({
          where: { name: record.residentName, unitId: record.unitId, status: "Active" },
        });
        for (const resident of moved) {
          const updated = await tx.resident.update({ where: { id: resident.id },
            data: { status: "Moved Out", moveOutDate: record.date } });
          await syncResidentDoor(tx, updated);
        }
      }
      await syncUnitOccupancy(tx, record.unitId);
    },
  },
};
