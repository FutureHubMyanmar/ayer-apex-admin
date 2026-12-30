import { NextResponse } from "next/server";
import { z } from "zod";
import { dashboardConfigSchema } from "@/lib/dashboard-builder/schemas";
import { prisma } from "@/lib/prisma";
import { canEditDashboard, requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { dashboardWidgetData } from "@/lib/server/dashboard-builder/data";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const inputSchema = z.object({
  revision: z.number().int().positive(),
  month: z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/),
  tower: z.string().max(100).default(""),
  config: dashboardConfigSchema,
}).strict();

export const POST = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "personal");
  const input = inputSchema.parse(await request.json());
  const dashboard = await prisma.dashboard.findUnique({ where: { id: params.id }, select: { ownerId: true, archivedAt: true, revision: true } });
  if (!dashboard || dashboard.archivedAt || !canEditDashboard(session, dashboard.ownerId)) throw new HttpError(404, "Dashboard not found");
  if (dashboard.revision !== input.revision) throw new HttpError(409, "Dashboard changed. Reload before previewing.");
  return NextResponse.json({ revision: dashboard.revision, ...await dashboardWidgetData(session, input.config, input) });
});
