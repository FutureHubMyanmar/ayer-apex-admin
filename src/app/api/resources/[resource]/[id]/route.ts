import { addTaskPhotoLinks } from "@/lib/server/task-photo-links";
import { NextResponse } from "next/server";
import { clientIp, handle, requireSession } from "@/lib/server/session";
import { deleteRecord, getFormatCtx, getRecord, getResource, updateRecord } from "@/lib/server/crud";
import { dashboardScope } from "@/lib/server/dashboard-summary";
import { money } from "@/lib/server/format";
import { writeAccessLog } from "@/lib/server/access-log";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ resource: string; id: string }> };

export const dynamic = "force-dynamic";

export const GET = handle(async (_req: Request, context: Ctx) => {
  const params = await context.params;
  const session = await requireSession();
  const row = await getRecord(getResource(params.resource), params.id, session);
  if (params.resource === "work-orders") await addTaskPhotoLinks(prisma, [row]);
  const model = getResource(params.resource).model;
  if (model === "maintenanceFee" || model === "utilityBill" || model === "lateFee") {
    // The invoice line stores the source model and ID, even for internet and entertainment.
    const line = await prisma.invoiceItem.findFirst({
      where: {
        sourceKey: model + ":" + params.id,
        invoice: { ...dashboardScope(getResource("invoices"), session), status: { not: "Cancelled" } },
      },
      select: { invoice: { select: { id: true, code: true, status: true } } },
      orderBy: { invoice: { issueDate: "desc" } },
    });
    const parentInvoice = line?.invoice ?? null;
    if (model === "lateFee") return NextResponse.json({ ...row, parentInvoice });
    const payment = await prisma.payment.aggregate({
      where: {
        ...dashboardScope(getResource("payments"), session),
        ...(model === "maintenanceFee" ? { maintenanceFeeId: params.id } : { utilityBillId: params.id }),
        status: "Completed",
      },
      _sum: { amount: true },
    });
    const ctx = await getFormatCtx();
    const direct = payment._sum.amount;
    const outstandingAmount = Math.max(0, Math.round(Number(row._raw.amount) * 100) - Math.round(Number(direct) * 100)) / 100;
    return NextResponse.json({ ...row, parentInvoice, directPaid: money(direct, ctx), outstandingAmount });
  }
  if (params.resource === "maintenance-requests") {
    const tables = await prisma.$queryRaw<{ name: string | null }[]>`SELECT to_regclass('public."VisitorImageImport"')::text AS name`;
    if (!tables[0]?.name) return NextResponse.json(row);
    const images = await prisma.$queryRaw<{ path: string; fileName: string | null }[]>`SELECT "path", "fileName" FROM "VisitorImageImport" WHERE "requestId" = ${params.id}`;
    const image = images[0];
    return NextResponse.json({ ...row, imageFileName: image?.fileName ?? image?.path.split(/[\\/]/).pop() ?? null });
  }
  return NextResponse.json(row);
});

export const PATCH = handle(async (req: Request, context: Ctx) => {
  const params = await context.params;
  const session = await requireSession();
  const row = await updateRecord(getResource(params.resource), params.id, await req.json(), session);
  await writeAccessLog(session.user.name ?? "Unknown", `Updated ${params.resource} ${row.code ?? ""}`.trim(), clientIp(req));
  return NextResponse.json(row);
});

// Both update methods use the same validation, authorization and access logging.
export const PUT = PATCH;

export const DELETE = handle(async (req: Request, context: Ctx) => {
  const params = await context.params;
  const session = await requireSession();
  const removed = await deleteRecord(getResource(params.resource), params.id, session);
  await writeAccessLog(session.user.name ?? "Unknown", `Deleted ${params.resource} ${removed.code ?? ""}`.trim(), clientIp(req));
  return NextResponse.json({ ok: true });
});
