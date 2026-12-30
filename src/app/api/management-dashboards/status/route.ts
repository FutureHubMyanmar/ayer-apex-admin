import { NextResponse } from "next/server";
import { dashboardAccess } from "@/lib/dashboard-builder/permissions";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
export const GET = handle(async () => {
  const session = await requireSession();
  return NextResponse.json({ enabled: dashboardAccess(session).view && process.env.MANAGEMENT_DASHBOARDS_ENABLED === "true" });
});
