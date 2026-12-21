import { z } from "zod";
import { hash } from "bcryptjs";
import { str, optStr, ref, date, optDate } from "@/lib/server/zod";
import { d, dt } from "@/lib/server/format";
import { ADMIN_ROLES, HttpError } from "@/lib/server/session";
import type { ResourceDef } from "./types";
import { cleanupReplacedFile } from "./files";

export const staffResources: Record<string, ResourceDef> = {
  staff: {
    permission: "staff",
    writeRoles: ADMIN_ROLES,
    deleteRoles: ADMIN_ROLES,
    model: "staff",
    prefix: "EMP",
    hidden: ["mobilePassword"],
    schema: z.object({
      name: str,
      email: optStr,
      phone: optStr,
      mobilePassword: z.string().min(6, "At least 6 characters").optional().or(z.literal("")),
      staffTypeId: ref,
      position: optStr,
      department: optStr,
      joinDate: optDate,
      status: str.default("Active"),
    }),
    include: { staffType: true },
    toData: async (input, _tx, existing) => {
      const { mobilePassword, ...rest } = input;
      if (mobilePassword) return { ...rest, mobilePassword: await hash(mobilePassword, 10) };
      if (!existing) throw new HttpError(400, "Mobile password is required");
      return rest;
    },
    orderBy: { name: "asc" },
    label: (r) => `${r.name}${r.position ? ` (${r.position})` : ""}`,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      mobileAccess: r.mobilePassword ? "Enabled" : "Not set",
      email: r.email ?? "-",
      phone: r.phone ?? "-",
      staffType: r.staffType?.name ?? "-",
      role: r.position ?? "-",
      dept: r.department ?? "-",
      joinDate: d(r.joinDate),
      status: r.status,
    }),
  },

  attendance: {
    permission: "staff",
    model: "attendance",
    prefix: "AT",
    schema: z.object({
      staffId: str,
      date: date.default(() => new Date()),
      checkIn: optStr,
      checkOut: optStr,
      status: str.default("Present"),
    }),
    include: { staff: true },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      name: r.staff?.name ?? "-",
      role: r.staff?.position ?? "-",
      date: d(r.date),
      checkIn: r.checkIn ?? "--:--",
      checkOut: r.checkOut ?? "--:--",
      time: `${r.checkIn ?? "--:--"} - ${r.checkOut ?? "--:--"}`,
      status: r.status,
    }),
  },

  shifts: {
    permission: "staff",
    model: "shift",
    prefix: "SH",
    schema: z.object({
      staffId: str,
      date: date,
      startTime: str,
      endTime: str,
      status: str.default("Scheduled"),
    }),
    include: { staff: true },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      name: r.staff?.name ?? "-",
      role: r.staff?.position ?? "-",
      date: d(r.date),
      shiftTime: `${r.startTime} - ${r.endTime}`,
      status: r.status,
    }),
  },

  documents: {
    permission: "documents",
    model: "document",
    prefix: "DOC",
    schema: z.object({
      name: str,
      documentTypeId: ref,
      date: date.default(() => new Date()),
      status: str.default("Active"),
      remark: optStr,
      fileId: ref,
    }),
    include: { documentType: true, file: { select: { id: true, name: true, mimeType: true, size: true } } },
    orderBy: { date: "desc" },
    label: (r) => r.name,
    serialize: (r) => {
      const size = r.file?.size ?? 0;
      return {
        code: r.code,
        name: r.name,
        documentType: r.documentType?.name ?? "-",
        type: r.file?.name?.split(".").pop()?.toUpperCase() ?? "-",
        size: size > 1024 * 1024 ? `${(size / 1024 / 1024).toFixed(1)} MB` : size ? `${Math.ceil(size / 1024)} KB` : "-",
        fileName: r.file?.name ?? null,
        fileUrl: r.file ? `/api/files/${r.file.id}` : null,
        date: d(r.date),
        status: r.status,
        remark: r.remark ?? "",
      };
    },
    afterWrite: cleanupReplacedFile("fileId"),
  },

  // -------------------------------------------------------------------------
  // User management (admins only)
  // -------------------------------------------------------------------------

  users: {
    permission: "users",
    model: "user",
    prefix: "USR",
    writeRoles: ADMIN_ROLES,
    deleteRoles: ADMIN_ROLES,
    hidden: ["password"],
    schema: z.object({
      name: str,
      email: z.string().trim().toLowerCase().email("Invalid email"),
      password: z.string().min(6, "At least 6 characters").optional().or(z.literal("")),
      roleId: ref,
      status: str.default("Active"),
    }),
    include: { role: true },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    toData: async (input, _tx, existing) => {
      const { password, ...rest } = input;
      if (password) return { ...rest, password: await hash(password, 10) };
      if (!existing) throw new (await import("@/lib/server/session")).HttpError(400, "Password is required");
      return rest;
    },
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      email: r.email,
      role: r.role?.name ?? "-",
      lastLogin: dt(r.lastLogin),
      status: r.status,
    }),
  },

  roles: {
    permission: "users",
    model: "role",
    prefix: "ROL",
    writeRoles: ADMIN_ROLES,
    deleteRoles: ADMIN_ROLES,
    schema: z.object({
      name: str,
      description: optStr,
      permissions: z.array(z.string()).default([]),
      status: str.default("Active"),
    }),
    include: { _count: { select: { users: true } } },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      description: r.description ?? "",
      permissions: r.permissions ?? [],
      users: r._count?.users ?? 0,
      status: r.status,
    }),
  },

  "access-logs": {
    permission: "users",
    model: "accessLog",
    prefix: "LOG",
    readOnly: true,
    deleteRoles: ADMIN_ROLES,
    schema: z.object({}),
    orderBy: { timestamp: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      user: r.userName,
      action: r.action,
      ipAddress: r.ipAddress ?? "-",
      timestamp: dt(r.timestamp),
      status: r.status,
    }),
  },
};
