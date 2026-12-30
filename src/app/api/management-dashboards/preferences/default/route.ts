import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const schema = z.object({ dashboardId: z.string().min(1).max(100) }).strict();

export const PUT = handle(async (request: Request) => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "personal");
  const { dashboardId } = schema.parse(await request.json());
  await prisma.$transaction(async tx => {
    const dashboard = await tx.dashboard.findUnique({ where: { id: dashboardId }, select: { ownerId: true, archivedAt: true } });
    if (!dashboard || dashboard.archivedAt || dashboard.ownerId !== session.user.id) {
      throw new HttpError(404, "Dashboard not found");
    }
    await tx.dashboardPreference.upsert({
      where: { userId: session.user.id },
      create: { userId: session.user.id, defaultDashboardId: dashboardId },
      update: { defaultDashboardId: dashboardId },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return NextResponse.json({ defaultDashboardId: dashboardId });
});

export const DELETE = handle(async () => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "personal");
  await prisma.dashboardPreference.updateMany({ where: { userId: session.user.id }, data: { defaultDashboardId: null } });
  return NextResponse.json({ defaultDashboardId: null });
});
