import { z } from "zod";
import { str, optStr, ref, date, optDate } from "@/lib/server/zod";
import { d, dt } from "@/lib/server/format";
import { noticeIsActive, pushPublishedNotice } from "@/lib/server/resident-notices";
import type { ResourceDef } from "./types";
import { cleanupReplacedFile } from "./files";

export const communicationResources: Record<string, ResourceDef> = {
  announcements: {
    model: "announcement",
    prefix: "ANN",
    schema: z.object({
      title: str,
      content: str,
      priority: str.default("Medium"),
      date: date.default(() => new Date()),
      status: str.default("Active"),
    }),
    orderBy: { date: "desc" },
    label: (r) => r.title,
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      content: r.content,
      priority: r.priority,
      date: d(r.date),
      status: r.status,
    }),
  },

  notices: {
    model: "notice",
    prefix: "NT",
    schema: z.object({
      title: str,
      content: optStr,
      audience: str.default("All Residents"),
      date: date.default(() => new Date()),
      expiresAt: optDate,
      status: str.default("Active"),
    }),
    afterSave: (record, before) => pushPublishedNotice({
      id: record.id, audience: record.audience, status: record.status, expiresAt: record.expiresAt,
    }, before && { status: before.status, expiresAt: before.expiresAt }),
    orderBy: { date: "desc" },
    label: (r) => r.title,
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      content: r.content ?? "",
      audience: r.audience,
      date: d(r.date),
      expiresAt: d(r.expiresAt),
      status: r.status === "Active" && !noticeIsActive({ status: r.status, expiresAt: r.expiresAt }) ? "Expired" : r.status,
    }),
  },

  broadcasts: {
    model: "broadcast",
    prefix: "BC",
    schema: z.object({
      title: str,
      message: optStr,
      channel: str.default("SMS"),
      audience: str.default("All Residents"),
      sentAt: optDate,
      status: str.default("Draft"),
    }),
    orderBy: { createdAt: "desc" },
    label: (r) => r.title,
    toData: (input) => {
      if (input.status === "Sent" && !input.sentAt) input.sentAt = new Date();
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      message: r.message ?? "",
      channel: r.channel,
      audience: r.audience,
      sentAt: dt(r.sentAt),
      status: r.status,
    }),
  },

  feedback: {
    model: "feedback",
    prefix: "FB",
    schema: z.object({
      residentId: ref,
      unitId: ref,
      subject: str,
      message: optStr,
      date: date.default(() => new Date()),
      status: str.default("Pending"),
    }),
    include: { resident: { include: { unit: true } }, unit: true },
    orderBy: { date: "desc" },
    label: (r) => r.subject,
    toData: async (input, tx) => {
      if (input.residentId && !input.unitId) {
        const resident = await tx.resident.findUnique({ where: { id: input.residentId } });
        if (resident?.unitId) input.unitId = resident.unitId;
      }
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      resident: r.resident?.name ?? "-",
      unit: r.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-",
      subject: r.subject,
      message: r.message ?? "",
      date: dt(r.date),
      status: r.status,
    }),
  },
};

// ---------------------------------------------------------------------------
// 360° panoramas
// ---------------------------------------------------------------------------

export const panoramaResources: Record<string, ResourceDef> = {
  panoramas: {
    model: "panorama",
    prefix: "PANO",
    schema: z.object({ title: str, description: optStr, fileId: str, unitId: ref, buildingId: ref }),
    include: { unit: { select: { unitNumber: true } }, building: { select: { name: true } }, file: { select: { id: true, name: true, size: true } } },
    orderBy: { createdAt: "desc" },
    label: (r) => r.title,
    toData: async (input, tx) => {
      // A unit photo belongs to the unit's building too
      if (input.unitId && !input.buildingId) {
        const unit = await tx.unit.findUnique({ where: { id: input.unitId } });
        if (unit?.buildingId) input.buildingId = unit.buildingId;
      }
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      description: r.description ?? "",
      unit: r.unit?.unitNumber ?? "-",
      building: r.building?.name ?? "-",
      imageUrl: r.file ? `/api/files/${r.file.id}` : null,
      fileName: r.file?.name ?? null,
      date: d(r.createdAt),
    }),
    afterWrite: cleanupReplacedFile("fileId"),
  },
};
