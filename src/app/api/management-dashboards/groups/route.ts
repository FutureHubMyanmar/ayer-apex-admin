import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";
import { prisma } from "@/lib/prisma";
import { builtInAccessSchema, builtInGroupAccess, builtInGroups, groupPrefix, groupSchema, visibleDashboardGroups } from "@/lib/server/dashboard-builder/groups";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const input = groupSchema.omit({ ownerId: true }).extend({ id: z.string().uuid().optional() }).strict();

export const GET = handle(async () => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session);
  const groups = await visibleDashboardGroups(session);
  const builtinAccess = await builtInGroupAccess(session);
  const ids = [...new Set(groups.flatMap(group => group.dashboards))];
  const dashboards = await prisma.dashboard.findMany({
    where: { id: { in: ids }, archivedAt: null }, select: { id: true, name: true },
  });
  const lookup = new Map(dashboards.map(item => [item.id, item]));
  const visible = groups.map(group => ({
    id: group.id, name: group.name,
    dashboards: group.dashboards.flatMap(id => lookup.get(id) ? [lookup.get(id)!] : []),
    ...(group.ownerId === session.user.id ? { roles: group.roles, users: group.users } : {}),
    editable: group.ownerId === session.user.id && dashboardAccess(session).share,
  }));
  if (!dashboardAccess(session).share) return NextResponse.json({ groups: visible, builtinAccess });
  const [roles, users, ownDashboards] = await Promise.all([
    prisma.role.findMany({ where: { status: "Active" }, select: { name: true }, orderBy: { name: "asc" } }),
    prisma.user.findMany({ where: { status: "Active" }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
    prisma.dashboard.findMany({ where: { ownerId: session.user.id, archivedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const canManageBuiltins = dashboardAccess(session).system;
  const settings = canManageBuiltins ? await prisma.setting.findMany({
    where: { key: { in: builtInGroups.map(group => groupPrefix + group.id) } },
  }) : [];
  const builtins = canManageBuiltins ? builtInGroups.map(group => {
    const setting = settings.find(item => item.key === groupPrefix + group.id);
    const grants = builtInAccessSchema.safeParse(setting?.value);
    return { ...group, configured: !!setting, roles: grants.success ? grants.data.roles : [], users: grants.success ? grants.data.users : [] };
  }) : [];
  return NextResponse.json({ groups: visible, builtinAccess, builtins, roles, users, ownDashboards });
});

export const PUT = handle(async (request: Request) => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "personal");
  if (!dashboardAccess(session).share) throw new HttpError(403, "Dashboard share permission required");
  const body = input.parse(await request.json());
  const id = body.id ?? randomUUID();
  const key = groupPrefix + id;
  const { id: _id, ...fields } = body;
  const group = groupSchema.parse({ ...fields, ownerId: session.user.id });
  const saved = await prisma.$transaction(async tx => {
    const old = await tx.setting.findUnique({ where: { key } });
    if (old) {
      const original = groupSchema.safeParse(old.value);
      if (!original.success || original.data.ownerId !== session.user.id) throw new HttpError(404, "Group not found");
    } else if (body.id) throw new HttpError(404, "Group not found");
    const [dashboards, roles, users] = await Promise.all([
      tx.dashboard.count({ where: { id: { in: [...new Set(group.dashboards)] }, ownerId: session.user.id, archivedAt: null } }),
      tx.role.count({ where: { name: { in: [...new Set(group.roles)] }, status: "Active" } }),
      tx.user.count({ where: { id: { in: [...new Set(group.users)] }, status: "Active" } }),
    ]);
    if (dashboards !== group.dashboards.length || roles !== group.roles.length || users !== group.users.length) {
      throw new HttpError(400, "Choose active users, roles and your own active dashboards.");
    }
    return tx.setting.upsert({ where: { key }, create: { key, value: group as Prisma.InputJsonValue },
      update: { value: group as Prisma.InputJsonValue } });
  });
  return NextResponse.json({ id: saved.key.slice(groupPrefix.length) });
});

export const DELETE = handle(async (request: Request) => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "personal");
  if (!dashboardAccess(session).share) throw new HttpError(403, "Dashboard share permission required");
  const { id } = z.object({ id: z.string().uuid() }).strict().parse(await request.json());
  const key = groupPrefix + id;
  const old = await prisma.setting.findUnique({ where: { key } });
  const group = groupSchema.safeParse(old?.value);
  if (!group.success || group.data.ownerId !== session.user.id) throw new HttpError(404, "Group not found");
  await prisma.setting.delete({ where: { key } });
  return NextResponse.json({ deleted: true });
});
