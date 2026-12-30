import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canEditDashboard, requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const POST = handle(async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "archive");
  const dashboard = await prisma.dashboard.findUnique({ where: { id: params.id }, select: { ownerId: true, archivedAt: true } });
  if (!dashboard?.archivedAt || !canEditDashboard(session, dashboard.ownerId)) throw new HttpError(404, "Dashboard not found");
  const restored = await prisma.dashboard.updateMany({
    where: { id: params.id, archivedAt: { not: null } },
    data: { archivedAt: null, revision: { increment: 1 } },
  });
  if (!restored.count) throw new HttpError(404, "Dashboard not found");
  return NextResponse.json({ restored: true });
});
