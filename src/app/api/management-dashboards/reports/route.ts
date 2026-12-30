import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { personalReportDashboards } from "@/lib/server/dashboard-builder/reports";
import { handle, requireSession } from "@/lib/server/session";

export const POST = handle(async () => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "create");
  const data = personalReportDashboards(session);
  // Concurrent tabs may initialize the same library. Never update an existing copy, even if archived.
  const result = data.length ? await prisma.dashboard.createMany({ data, skipDuplicates: true }) : { count: 0 };
  return NextResponse.json(result);
});
