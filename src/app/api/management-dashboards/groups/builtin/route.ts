import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";
import { prisma } from "@/lib/prisma";
import { builtInAccessSchema, groupPrefix } from "@/lib/server/dashboard-builder/groups";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const input = builtInAccessSchema.extend({ id: z.enum(["builtin-system", "builtin-financial", "builtin-operational"]) }).strict();
export const PUT = handle(async (request: Request) => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "system");
  if (!dashboardAccess(session).share) throw new HttpError(403, "Dashboard share permission required");
  const { id, roles, users } = input.parse(await request.json());
  await prisma.$transaction(async tx => {
    const [roleCount, userCount] = await Promise.all([
      tx.role.count({ where: { name: { in: [...new Set(roles)] }, status: "Active" } }),
      tx.user.count({ where: { id: { in: [...new Set(users)] }, status: "Active" } }),
    ]);
    if (roleCount !== roles.length || userCount !== users.length) throw new HttpError(400, "Choose active users and roles.");
    const key = groupPrefix + id;
    const value = { roles, users } as Prisma.InputJsonValue;
    await tx.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  });
  return NextResponse.json({ saved: true });
});
