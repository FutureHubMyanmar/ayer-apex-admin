import { readDashboard } from "@/lib/server/dashboard-builder/read";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { dashboardConfigSchema } from "@/lib/dashboard-builder/schemas";
import { prisma } from "@/lib/prisma";
import { canEditDashboard, requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export const GET = handle(async (_request: Request, context: Context) => {
  const params = await context.params;
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  return NextResponse.json(await readDashboard(session, params.id));
});

const saveSchema = z.object({ revision: z.number().int().positive(), config: dashboardConfigSchema }).strict();

export const PUT = handle(async (request: Request, context: Context) => {
  const params = await context.params;
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "personal");
  const input = saveSchema.parse(await request.json());
  const existing = await prisma.dashboard.findUnique({ where: { id: params.id }, select: { ownerId: true, archivedAt: true } });
  if (!existing || existing.archivedAt || !canEditDashboard(session, existing.ownerId)) throw new HttpError(404, "Dashboard not found");
  const updated = await prisma.dashboard.updateMany({
    where: { id: params.id, revision: input.revision, archivedAt: null },
    data: { name: input.config.name, config: input.config as Prisma.InputJsonValue, revision: { increment: 1 } },
  });
  if (!updated.count) throw new HttpError(409, "Dashboard changed. Reload before saving.");
  return NextResponse.json({ id: params.id, revision: input.revision + 1 });
});

export const DELETE = handle(async (_request: Request, context: Context) => {
  const params = await context.params;
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "archive");
  const dashboard = await prisma.dashboard.findUnique({ where: { id: params.id }, select: { ownerId: true, archivedAt: true } });
  if (!dashboard || dashboard.archivedAt || !canEditDashboard(session, dashboard.ownerId)) throw new HttpError(404, "Dashboard not found");
  const result = await prisma.$transaction(async tx => {
    const updated = await tx.dashboard.updateMany({
      where: { id: params.id, archivedAt: null },
      data: { archivedAt: new Date(), revision: { increment: 1 } },
    });
    if (updated.count) await tx.dashboardPreference.updateMany({ where: { defaultDashboardId: params.id }, data: { defaultDashboardId: null } });
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  if (!result.count) throw new HttpError(404, "Dashboard not found");
  return NextResponse.json({ archived: true });
});
