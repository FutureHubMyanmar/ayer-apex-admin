import { createUserProfile } from "./user-profile";
import { nextCode } from "../codes";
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
      email: z.string().trim().email().toLowerCase(),
      phone: optStr,
      staffTypeId: ref,
      mobilePassword: z.string().min(6, "At least 6 characters").optional().or(z.literal("")),
      roleId: str,
      position: optStr,
      department: optStr,
      joinDate: optDate,
      status: str.default("Active"),
    }),
    include: { role: { select: { name: true } }, user: { select: { roleId: true, role: { select: { name: true } } } } },
    toData: async (input, tx, existing) => {
      const { mobilePassword, roleId, ...profile } = input;
      const password = mobilePassword ? await hash(mobilePassword, 10) : undefined;
      if (!existing && !password) throw new HttpError(400, "Login password is required");
      if (roleId && !await tx.role.count({ where: { id: roleId, status: "Active" } })) {
        throw new HttpError(400, "Select an active role");
      }
      if (existing?.userId) {
        await tx.user.update({ where: { id: existing.userId }, data: {
          name: profile.name, email: profile.email, roleId, password,
        } });
        return { ...profile, mobilePassword: password };
      }
      const email = profile.email ?? existing?.email;
      const credential = password ?? existing?.mobilePassword;
      const assignedRole = roleId ?? existing?.roleId;
      if (email && credential && assignedRole) {
        const user = await tx.user.create({ data: {
          code: await nextCode(tx, "USR"), name: profile.name ?? existing?.name,
          email: email.trim().toLowerCase(), roleId: assignedRole, password: credential,
        } });
        return { ...profile, mobilePassword: password, userId: user.id, roleId: null };
      }
      return { ...profile, mobilePassword: password, roleId };
    },
    afterWrite: async (tx, record, before) => {
      if (!record && before?.userId) await tx.user.update({ where: { id: before.userId }, data: { status: "Inactive" } });
    },
    orderBy: { name: "asc" },
    label: (r) => `${r.name}${r.position ? ` (${r.position})` : ""}`,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      mobileAccess: (r.mobilePassword || r.userId) ? "Enabled" : "Not set",
      email: r.email ?? "-",
      phone: r.phone ?? "-",
      roleId: r.user ? r.user.roleId : r.roleId,
      accountRole: (r.userId ? r.user?.role : r.role)?.name ?? "-",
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
    toData: async (input, tx, existing) => {
      const { password, ...rest } = input;
      const credential = password ? await hash(password, 10) : undefined;
      if (existing) {
        await tx.resident.updateMany({ where: { userId: existing.id }, data: {
          name: rest.name, email: rest.email, roleId: rest.roleId,
        } });
        await tx.staff.updateMany({ where: { userId: existing.id }, data: {
          name: rest.name, email: rest.email, mobilePassword: credential,
        } });
      }
      if (credential) return { ...rest, password: credential };
      if (!existing) throw new HttpError(400, "Password is required");
      return rest;
    },
    afterWrite: async (tx, account, before) => {
      if (account && !before) await createUserProfile(tx, account);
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
      profileKind: z.enum(["Automatic", "User", "Resident", "Employee"]).default("Automatic"),
      permissions: z.array(z.string()).default([]),
      actionChanges: z.record(z.boolean()).optional(),
      status: str.default("Active"),
    }),
    async toData({ actionChanges, ...data }, _tx, existing) {
      if (!actionChanges || !Object.keys(actionChanges).length) return data;
      const { pageActionGrants } = await import("../page-action-catalog");
      const rules = pageActionGrants(data.name ?? existing?.name);
      const hidden = new Set<string>(existing?.hiddenSidebar ?? []);
      for (const [key, enabled] of Object.entries(actionChanges)) {
        if (!Object.hasOwn(rules, key)) throw new HttpError(400, "This action is restricted for this role.");
        if (enabled) hidden.delete(key);
        else hidden.add(key);
      }
      return { ...data, hiddenSidebar: [...hidden] };
    },
    include: { _count: { select: { users: true, employees: { where: { userId: null } }, residents: { where: { userId: null } } } } },
    orderBy: { name: "asc" },
    label: (r) => r.name,
    serialize: (r) => ({
      code: r.code,
      name: r.name,
      description: r.description ?? "",
      permissions: r.permissions ?? [],
      profileKind: r.profileKind,
      users: (r._count?.users ?? 0) + (r._count?.employees ?? 0) + (r._count?.residents ?? 0),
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
