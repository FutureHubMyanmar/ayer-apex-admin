import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { appDayjs as dayjs } from "@/lib/date-time";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { num } from "@/lib/server/format";
import { clientIp, handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { canCreateInvoice } from "@/lib/invoice-permissions";
import { writeAccessLog } from "@/lib/server/access-log";
import { notifyResidentBillCreated } from "@/lib/server/resources/billing";
import { invoicedCharges, outstandingBookings } from "@/lib/server/invoice-bills";

export const dynamic = "force-dynamic";

const body = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/).optional() });

/**
 * Creates this month's maintenance-fee invoice for every occupied unit with a monthly
 * fee. Units that already have that month's invoice are skipped, so it is safe to press
 * the button more than once.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireModuleSession("billing");
  assertPageAction(session, "invoices", "create");
  if (!canCreateInvoice(session.user)) throw new HttpError(403, "You do not have permission to create invoices.");
  const { month } = body.parse(await req.json().catch(() => ({})));
  const start = month ? dayjs(`${month}-01`) : dayjs().startOf("month");
  const label = start.format("MMMM YYYY");
  const note = `Monthly fee ${label}`;

  const units = await prisma.unit.findMany({
    where: { status: "Occupied", monthlyFee: { gt: 0 } },
    include: { residents: { where: { status: "Active" }, orderBy: { moveInDate: "asc" }, take: 1 } },
    orderBy: { unitNumber: "asc" },
  });
  const existing = new Set(
    (await prisma.invoice.findMany({ where: { note, status: { not: "Cancelled" } }, select: { unitId: true } })).map((i) => i.unitId)
  );

  const created: string[] = [];
  for (const unit of units) {
    if (existing.has(unit.id)) continue;
    const invoice = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Unit" WHERE id = ${unit.id} FOR UPDATE`;
      if ((await invoicedCharges(tx, unit.id, start)).has("maintenance fee")) return null;
      const residentId = unit.residents[0]?.id ?? null;
      const bookings = (await outstandingBookings(tx, unit.id, true))
        .filter(item => !item.residentId || item.residentId === residentId)
        .map(({ sourceKey, description, quantity, unitPrice }) => ({ sourceKey, description, quantity, unitPrice }));
      const amount = bookings.reduce((total, item) => total.plus(item.unitPrice), unit.monthlyFee);
      const saved = await tx.invoice.create({
        data: {
          code: await nextCode(tx, "INV-{YEAR}"),
          unitId: unit.id,
          residentId,
          issueDate: new Date(),
          dueDate: start.date(15).toDate(),
          amount,
          status: "Unpaid",
          note,
          items: { create: [
            { description: `Monthly Maintenance Fee - ${unit.unitNumber} (${label})`, quantity: 1, unitPrice: num(unit.monthlyFee) },
            ...bookings,
          ] },
        },
      });
      await notifyResidentBillCreated(tx, "invoice", saved);
      return saved;
    });
    if (invoice) created.push(invoice.code);
  }

  await writeAccessLog(session.user.name ?? "Unknown", `Generated ${created.length} invoices for ${label}`, clientIp(req));
  return NextResponse.json({ month: label, created: created.length, skipped: units.length - created.length, codes: created });
});
