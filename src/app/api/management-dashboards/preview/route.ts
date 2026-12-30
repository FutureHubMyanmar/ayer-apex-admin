import { NextResponse } from "next/server";
import { z } from "zod";
import { dashboardConfigSchema } from "@/lib/dashboard-builder/schemas";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { dashboardWidgetData } from "@/lib/server/dashboard-builder/data";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, requireSession } from "@/lib/server/session";

const inputSchema = z.object({
  month: z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/),
  tower: z.string().max(100).default(""),
  config: dashboardConfigSchema,
}).strict();

// New dashboards have no ID until their first explicit save.
export const POST = handle(async (request: Request) => {
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "create");
  const { config, month, tower } = inputSchema.parse(await request.json());
  return NextResponse.json(await dashboardWidgetData(session, config, { month, tower }), {
    headers: { "Cache-Control": "private, no-store" },
  });
});
