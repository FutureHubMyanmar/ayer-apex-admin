import { customFieldLabels } from "@/lib/custom-field-labels";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { str, optStr, ref, money, int, optInt, optNum } from "@/lib/server/zod";
import { money as fmtMoney, num, d } from "@/lib/server/format";
import type { ResourceDef, Row } from "./types";
import { cleanupReplacedFile } from "./files";

const activeResident = (u: Row) => u.residents?.find((r: Row) => r.status === "Active");

export const propertyResources: Record<string, ResourceDef> = {
  buildings: {
    model: "building",
    prefix: "BLD",
    schema: z.object({
      name: str,
      address: optStr,
      manager: optStr,
      constructionYear: optInt,
      status: z.preprocess((value) => value ?? undefined, str.default("Active")),
      color: z.preprocess((value) => value ?? undefined, str.default("blue")),
      layoutCols: int.min(1).max(60).default(6),
      layoutRows: int.min(1).max(60).default(4),
      floorHeight: z.coerce.number().min(1).max(20).default(3),
      modelFileId: ref,
      modelScale: z.coerce.number().positive().default(1),
      modelKind: z.enum(["building", "unit"]).default("building"),
      // Fractions (0–1) of the model's height/footprint; null resets to auto-detection
      modelOverlay: z
        .object({
          bottom: z.number().min(0).max(1),
          top: z.number().min(0).max(1),
          left: z.number().min(0).max(0.95),
          right: z.number().min(0).max(0.95),
          front: z.number().min(0).max(0.95),
          back: z.number().min(0).max(0.95),
          rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]),
        })
        .refine((o) => o.top > o.bottom, "Top must be above bottom")
        .refine((o) => o.left + o.right <= 0.95, "Left and right margins must leave at least 5% width")
        .refine((o) => o.front + o.back <= 0.95, "Front and back margins must leave at least 5% depth")
        .nullable()
        .optional(),
    }),
    include: {
      _count: { select: { floors: true, units: true } },
      modelFile: { select: { id: true, name: true, size: true } },
    },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      address: r.address ?? "-",
      manager: r.manager ?? "-",
      constructionYear: r.constructionYear ?? "-",
      floors: r._count?.floors ?? 0,
      units: r._count?.units ?? 0,
      status: r.status,
      color: r.color,
      modelFileName: r.modelFile?.name ?? null,
      modelUrl: r.modelFile ? `/api/files/${r.modelFile.id}` : null,
    }),
    // Prisma needs DbNull (not null) to clear a nullable Json column
    toData: (input) => (input.modelOverlay === null ? { ...input, modelOverlay: Prisma.DbNull } : input),
    afterWrite: cleanupReplacedFile("modelFileId"),
  },

  floors: {
    model: "floor",
    prefix: "FL",
    schema: z.object({
      buildingId: str,
      name: str,
      level: z.preprocess((value) => value ?? undefined, int.default(1)),
      type: z.preprocess((value) => value ?? undefined, str.default("Residential")),
    }),
    include: { building: true, units: { select: { status: true } } },
    orderBy: [{ building: { name: "asc" } }, { level: "asc" }],
    label: (r) => `${r.building?.name ?? ""} - ${r.name}`.trim(),
    serialize: (r) => ({
      code: r.code,
      building: r.building?.name ?? "-",
      floor: r.name,
      level: r.level,
      units: r.units?.length ?? 0,
      occupiedUnits: r.units?.filter((u: Row) => u.status === "Occupied").length ?? 0,
      status: r.units?.length ? "Active" : "Empty",
      type: r.type,
      color: r.type === "Premium" ? "violet" : r.type === "Commercial" ? "orange" : "blue",
    }),
  },

  units: {
    model: "unit",
    prefix: "UNT",
    schema: z.object({
      unitNumber: str,
      buildingId: ref,
      floorId: ref,
      unitTypeId: ref,
      bedrooms: z.preprocess((value) => value ?? undefined, int.default(1)),
      bathrooms: z.preprocess((value) => value ?? undefined, int.default(1)),
      size: optNum,
      status: z.preprocess((value) => value ?? undefined, str.default("Available")),
      monthlyFee: z.preprocess((value) => value ?? undefined, money.default(0)),
    }),
    include: {
      building: true,
      floor: { include: { building: { select: { name: true } } } },
      unitType: true,
      residents: { where: { status: "Active" }, orderBy: { createdAt: "asc" } },
    },
    orderBy: { unitNumber: "asc" },
    label: (r) => r.unitNumber,
    toData: async (input, tx) => {
      // Keep building in sync with the chosen floor
      if (input.floorId && !input.buildingId) {
        const floor = await tx.floor.findUnique({ where: { id: input.floorId } });
        if (floor) input.buildingId = floor.buildingId;
      }
      return input;
    },
    serialize: (r, ctx) => ({
      // Units are identified by their unit number throughout the UI
      code: r.unitNumber,
      unitNumber: r.unitNumber,
      interiorModelUrl: r.interiorModelFileId ? `/api/files/${r.interiorModelFileId}` : null,
      buildingApartmentModelUrl: r.building?.modelKind === "unit" && r.building.modelFileId ? `/api/files/${r.building.modelFileId}` : null,
      building: r.building?.name ?? r.floor?.building?.name ?? "-",
      floor: r.floor?.level ?? "-",
      floorName: r.floor?.name ?? "-",
      type: r.unitType?.name ?? "-",
      isOffice: r.unitType?.isOffice ?? false,
      bedrooms: r.bedrooms,
      bathrooms: r.bathrooms,
      size: r.size,
      area: r.size != null ? `${r.size} sqft` : "-",
      moveInDate: d(activeResident(r)?.moveInDate),
      status: r.status,
      monthlyFee: fmtMoney(r.monthlyFee, ctx),
      resident: activeResident(r)?.name ?? "-",
      hasActiveResident: !!activeResident(r),
      color: r.status === "Occupied" ? "blue" : r.status === "Available" ? "green" : "orange",
    }),
  },

  facilities: {
    model: "facility",
    prefix: "FAC",
    schema: z.object({
      name: str,
      location: optStr,
      status: z.preprocess((value) => value ?? undefined, str.default("Open")),
      openingTime: optStr,
      closeTime: optStr,
      capacity: optInt,
      remark: optStr,
      color: z.preprocess((value) => value ?? undefined, str.default("blue")),
    }),
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      location: r.location ?? "-",
      status: r.status,
      color: r.color,
      openingTime: r.openingTime ?? "-",
      closeTime: r.closeTime ?? "-",
      capacity: r.capacity != null ? `${r.capacity} Persons` : "-",
      schedule: r.openingTime || r.closeTime ? `${r.openingTime ?? "?"} - ${r.closeTime ?? "?"}` : "-",
      remark: r.remark ?? "",
      description: r.remark ?? "",
    }),
  },

  "unit-types": {
    model: "unitType",
    prefix: "TYP",
    schema: z.object({
      name: str,
      size: optNum,
      rooms: int.default(1),
      price: money.default(0),
      color: str.default("blue"),
      customFields: customFieldLabels.optional(),
      isServiceApartment: z.boolean().default(false),
      isOffice: z.boolean().default(false),
    }),
    include: { _count: { select: { units: true } } },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r, ctx) => ({
      code: r.code,
      name: r.name,
      size: r.size != null ? `${num(r.size).toLocaleString()} sqft` : "-",
      rooms: `${r.rooms} ${r.rooms === 1 ? "Room" : "Rooms"}`,
      price: fmtMoney(r.price, ctx),
      units: r._count?.units ?? 0,
      color: r.color,
      isServiceApartment: r.isServiceApartment,
      isOffice: r.isOffice,
      customFields: r.customFields ?? [],
    }),
  },
};
