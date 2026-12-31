import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { dashboardConfigSchema } from "@/lib/dashboard-builder/schemas";
import { prisma } from "@/lib/prisma";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, requireSession } from "@/lib/server/session";
import { builtInGroupAccess, dashboardBuiltInGroup } from "@/lib/server/dashboard-builder/groups";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "personal");
  const archived = new URL(request.url).searchParams.get("archived") === "true";
  if (archived) requireDashboardAccess(session, "archive");
  const [dashboards, access] = await Promise.all([prisma.dashboard.findMany({
    where: { ownerId: session.user.id, archivedAt: archived ? { not: null } : null },
    select: { id: true, name: true, revision: true, updatedAt: true, archivedAt: true },
    orderBy: { updatedAt: "desc" },
  }), builtInGroupAccess(session)]);
  return NextResponse.json(dashboards.filter(dashboard => {
    const group = dashboardBuiltInGroup(dashboard.id);
    return !group || access[group];
  }));
});

export const POST = handle(async (request: Request) => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "create");
  const config = dashboardConfigSchema.parse(await request.json());
  const dashboard = await prisma.dashboard.create({
    data: { ownerId: session.user.id, name: config.name, config: config as Prisma.InputJsonValue },
    select: { id: true, revision: true },
  });
  return NextResponse.json(dashboard, { status: 201 });
});
