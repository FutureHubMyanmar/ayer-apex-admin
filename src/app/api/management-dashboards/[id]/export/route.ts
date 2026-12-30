import { readDashboard } from "@/lib/server/dashboard-builder/read";
import { NextResponse } from "next/server";
import { z } from "zod";
import { dashboardConfigSchema } from "@/lib/dashboard-builder/schemas";
import { requireDashboardAccess } from "@/lib/server/dashboard-builder/access";
import { dashboardWidgetData } from "@/lib/server/dashboard-builder/data";
import { dashboardExport } from "@/lib/server/dashboard-builder/export";
import { requireDashboardBuilderEnabled } from "@/lib/server/dashboard-builder/feature";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const schema = z.object({
  revision: z.number().int().positive(),
  month: z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/),
  tower: z.string().max(100).default(""),
  format: z.enum(["csv", "xlsx"]),
}).strict();

export const POST = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  requireDashboardBuilderEnabled();
  const session = await requireSession();
  requireDashboardAccess(session, "export");
  const input = schema.parse(await request.json());
  const dashboard = await readDashboard(session, params.id);
  if (dashboard.revision !== input.revision) throw new HttpError(409, "Dashboard changed. Reload before exporting.");
  const config = dashboardConfigSchema.parse(dashboard.config);
  const data = await dashboardWidgetData(session, config, { ...input, export: "1" });
  const body = await dashboardExport(config, data, input, input.format);
  return new NextResponse(body, { headers: {
    "Content-Type": input.format === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="dashboard-${input.month}.${input.format}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
});
