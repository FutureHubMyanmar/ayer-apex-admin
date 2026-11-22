import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getResource } from "@/lib/server/crud";
import { dashboardScope, summarizeRecords, type SummaryDelegate } from "@/lib/server/dashboard-summary";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request, { params }: { params: { resource: string } }) => {
  const session = await requireSession();
  const def = getResource(params.resource);
  const where = dashboardScope(def, session);
  // Derive only aggregate-capable fields from the installed model, never from URL input.
  const model = Prisma.dmmf.datamodel.models.find(item =>
    item.name.charAt(0).toLowerCase() + item.name.slice(1) === def.model);
  const fields = new Set(model?.fields.map(field => field.name));
  const dateField = fields.has("createdAt") ? "createdAt" : fields.has("timestamp") ? "timestamp" : null;
  if (!dateField) throw new HttpError(404, "This resource has no dashboard summary");
  const delegate = (prisma as unknown as Record<string, SummaryDelegate>)[def.model];
  return Response.json(await summarizeRecords(delegate, {
    where,
    dateField,
    statusField: fields.has("status") ? "status" : undefined,
    activity: dateField === "timestamp" ? "logged" : "created",
    trend: new URL(req.url).searchParams.get("trend") === "1",
  }), { headers: { "Cache-Control": "private, no-store" } });
});
