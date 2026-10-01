import { z } from "zod";
import { str, optStr, ref, date, optDate, money } from "@/lib/server/zod";
import { money as fmtMoney, d, dt } from "@/lib/server/format";
import type { ResourceDef, Tx } from "./types";

/** A slot is Occupied while an active vehicle is assigned to it. */
async function syncSlot(tx: Tx, slotId?: string | null) {
  if (!slotId) return;
  const slot = await tx.parkingSlot.findUnique({ where: { id: slotId } });
  if (!slot || slot.status === "Maintenance" || slot.status === "Reserved") return;
  const active = await tx.vehicle.count({ where: { slotId, status: "Active" } });
  const status = active > 0 ? "Occupied" : "Available";
  if (slot.status !== status) await tx.parkingSlot.update({ where: { id: slotId }, data: { status } });
}

export const parkingResources: Record<string, ResourceDef> = {
  "parking-slots": {
    model: "parkingSlot",
    prefix: "P",
    manualCode: true,
    schema: z.object({
      code: str,
      zone: str,
      type: str.default("Resident"),
      status: str.default("Available"),
      unitId: ref,
      monthlyFee: money.default(0),
    }),
    include: {
      unit: { include: { residents: { where: { status: "Active" }, take: 1 } } },
      vehicles: { where: { status: "Active" }, take: 1 },
    },
    orderBy: { code: "asc" },
    label: (r) => `${r.code} (${r.zone})`,
    serialize: (r, ctx) => {
      const vehicle = r.vehicles?.[0];
      const occupant = vehicle?.ownerName ?? r.unit?.residents?.[0]?.name ?? "-";
      return {
        code: r.code,
        zone: r.zone,
        type: r.type,
        unit: r.unit?.unitNumber ?? "-",
        resident: occupant,
        occupant,
        vehicle: vehicle?.plateNumber ?? "-",
        monthlyFee: fmtMoney(r.monthlyFee, ctx),
        status: r.status,
        color: r.status === "Occupied" ? "blue" : r.status === "Available" ? "green" : "orange",
      };
    },
  },

  vehicles: {
    model: "vehicle",
    prefix: "VR",
    schema: z.object({
      ownerName: str,
      role: str.default("Resident"),
      unitId: ref,
      plateNumber: str,
      model: optStr,
      slotId: ref,
      status: str.default("Active"),
    }),
    include: { unit: true, slot: true },
    orderBy: { ownerName: "asc" },
    label: (r) => `${r.plateNumber} (${r.ownerName})`,
    serialize: (r) => ({
      code: r.code,
      owner: r.ownerName,
      role: r.role,
      unit: r.unit?.unitNumber ?? "-",
      vehicle: r.plateNumber,
      model: r.model ?? "-",
      slot: r.slot?.code ?? "-",
      status: r.status,
    }),
    afterWrite: async (tx, record, before) => {
      await syncSlot(tx, record?.slotId);
      if (before?.slotId && before.slotId !== record?.slotId) await syncSlot(tx, before.slotId);
    },
  },

  "guest-parking": {
    model: "guestParking",
    prefix: "GP",
    schema: z.object({
      guestName: str,
      hostUnitId: ref,
      plateNumber: str,
      slot: optStr,
      arrival: date.default(() => new Date()),
      departure: optDate,
      status: str.default("Active"),
    }),
    include: { hostUnit: true },
    orderBy: { arrival: "desc" },
    label: (r) => r.code,
    toData: (input) => {
      if (input.status === "Departed" && !input.departure) input.departure = new Date();
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      guestName: r.guestName,
      hostUnit: r.hostUnit?.unitNumber ?? "-",
      vehicle: r.plateNumber,
      slot: r.slot ?? "-",
      arrival: dt(r.arrival),
      departure: dt(r.departure),
      status: r.status,
    }),
  },

  "parking-fees": {
    model: "parkingFee",
    prefix: "FEE",
    schema: z.object({
      vehicleId: ref,
      slotId: ref,
      type: str.default("Monthly"),
      amount: money,
      date: date.default(() => new Date()),
      status: str.default("Unpaid"),
    }),
    include: { vehicle: { include: { slot: true } }, slot: true },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    toData: async (input, tx) => {
      if (input.vehicleId && !input.slotId) {
        const v = await tx.vehicle.findUnique({ where: { id: input.vehicleId } });
        if (v?.slotId) input.slotId = v.slotId;
      }
      return input;
    },
    serialize: (r, ctx) => ({
      code: r.code,
      vehicle: r.vehicle?.plateNumber ?? "-",
      owner: r.vehicle?.ownerName ?? "-",
      slot: r.slot?.code ?? r.vehicle?.slot?.code ?? "-",
      type: r.type,
      amount: fmtMoney(r.amount, ctx),
      date: d(r.date),
      status: r.status,
    }),
  },
};
