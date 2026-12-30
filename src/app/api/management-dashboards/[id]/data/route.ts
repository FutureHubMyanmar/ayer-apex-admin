import { readDashboard } from "@/lib/server/dashboard-builder/read";
import { NextResponse } from "next/server";
import { z } from "zod";
import { dashboardConfigSchema } from "@/lib/dashboard-builder/schemas";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { dashboardWidgetData } from "@/lib/server/dashboard-builder/data";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const inputSchema = z.object({
  revision: z.number().int().positive(),
  month: z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/),
  tower: z.string().max(100).default(""),
}).strict();

export const POST = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session);
  const input = inputSchema.parse(await request.json());
  const dashboard = await readDashboard(session, params.id);
  if (dashboard.revision !== input.revision) throw new HttpError(409, "Dashboard changed. Reload before refreshing.");
  const config = dashboardConfigSchema.parse(dashboard.config);
  return NextResponse.json({ revision: dashboard.revision, ...await dashboardWidgetData(session, config, input) });
});
