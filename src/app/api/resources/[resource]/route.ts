import { invoiceListCharges } from "@/lib/server/invoice-list-charges";
import { dashboardScope } from "@/lib/server/dashboard-summary";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { clientIp, handle, HttpError, requireSession } from "@/lib/server/session";
import { canCreateInvoice } from "@/lib/invoice-permissions";
import { createRecord, getResource, listRecords, getFormatCtx, serializeRow } from "@/lib/server/crud";
import { writeAccessLog } from "@/lib/server/access-log";

type Ctx = { params: Promise<{ resource: string }> };

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request, context: Ctx) => {
  const params = await context.params;
  const session = await requireSession();
  const def = getResource(params.resource);
  const query = new URL(req.url).searchParams;
  const rows = await listRecords(def, query, session);
  if (params.resource === "parking-fees" && !query.size) {
    const charges = await invoiceListCharges(prisma, params.resource, dashboardScope(getResource("invoices"), session));
    const ctx = await getFormatCtx();
    const merged = [...rows, ...charges.map(charge => ({
      ...serializeRow(def, charge, ctx), invoiceId: charge.invoiceId,
    }))];
    return NextResponse.json(merged.sort((a, b) => b._raw.createdAt.localeCompare(a._raw.createdAt)));
  }
  return NextResponse.json(rows);
});

export const POST = handle(async (req: Request, context: Ctx) => {
  const params = await context.params;
  const session = await requireSession();
  const def = getResource(params.resource);
  if (def.model === "invoice" && !canCreateInvoice(session.user)) {
    throw new HttpError(403, "You do not have permission to create invoices.");
  }
  const row = await createRecord(def, await req.json(), session);
  await writeAccessLog(session.user.name ?? "Unknown", `Created ${params.resource} ${row.code ?? ""}`.trim(), clientIp(req));
  return NextResponse.json(row, { status: 201 });
});
