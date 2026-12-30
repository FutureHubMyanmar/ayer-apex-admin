import { readDashboard } from "@/lib/server/dashboard-builder/read";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { dashboardConfigSchema } from "@/lib/dashboard-builder/schemas";
import { prisma } from "@/lib/prisma";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const POST = handle(async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "create");
  const source = await readDashboard(session, params.id);
  const original = dashboardConfigSchema.parse(source.config);
  const config = dashboardConfigSchema.parse({
    ...original,
    name: original.name.slice(0, 113) + " (copy)",
    widgets: original.widgets.map(widget => ({ ...widget, id: randomUUID() })),
  });
  const created = await prisma.dashboard.create({
    data: { ownerId: session.user.id, name: config.name, config: config as Prisma.InputJsonValue },
    select: { id: true, revision: true },
  });
  return NextResponse.json(created, { status: 201 });
});
