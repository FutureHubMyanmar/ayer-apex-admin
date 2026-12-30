import { assertPageAction } from "@/lib/server/page-action-access";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { appDayjs } from "@/lib/date-time";
import { getFormatCtx } from "@/lib/server/crud";
import { dt, money } from "@/lib/server/format";
import { clientIp, handle, HttpError, MANAGER_ROLES, requireModuleSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { bookingTypes } from "@/lib/server/booking-bill";

export const dynamic = "force-dynamic";

function duration(start: Date, end: Date | null) {
  if (!end || end <= start) return "-";
  const minutes = Math.floor(end.getTime() / 60000) - Math.floor(start.getTime() / 60000);
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (!minutes) return "<1m";
  return [hours && hours + "h", remaining && remaining + "m"].filter(Boolean).join(" ");
}

async function requireBilling(roles?: string[]) {
  const session = await requireModuleSession("billing", roles);
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "Billing access required");
  return session.user;
}

const params = z.object({
  kind: z.string().max(50).optional(),
  id: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  size: z.coerce.number().int().min(1).max(100).default(10),
  start: z.string().date().optional(),
  end: z.string().date().optional(),
  sort: z.enum(["code", "startAt", "amount", "status", "kind"]).default("startAt"),
  direction: z.enum(["asc", "desc"]).default("desc"),
});

export const GET = handle(async (req: Request) => {
  const user = await requireBilling();
  const input = params.parse(Object.fromEntries(new URL(req.url).searchParams));
  const where: Prisma.AmenityBookingWhereInput = {
    AND: [{ OR: [{ bill: { isNot: null } }, { status: "Pending" }] }],
  };
  if (input.id) where.id = input.id;
  if (input.q) {
    const match = { contains: input.q, mode: "insensitive" as const };
    where.OR = [
      { code: match }, { bill: { code: match } }, { room: match }, { kind: match }, { resident: { name: match } },
      { unit: { unitNumber: match } }, { unitId: null, resident: { unit: { unitNumber: match } } },
    ];
  }
  if (input.start || input.end) where.startAt = {
    gte: input.start ? appDayjs(input.start).startOf("day").toDate() : undefined,
    lt: input.end ? appDayjs(input.end).startOf("day").add(1, "day").toDate() : undefined,
  };
  const unit = { select: { unitNumber: true } };
  const [records, groups, ctx] = await Promise.all([
    prisma.amenityBooking.findMany({
      where: { ...where, kind: input.kind || undefined }, skip: (input.page - 1) * input.size, take: input.size,
      orderBy: [{ [input.sort]: input.direction }, { id: "desc" }],
      include: { bill: true, unit, resident: { select: { name: true, unit } } },
    }),
    prisma.amenityBooking.groupBy({ by: ["kind"], where, _count: true, orderBy: { kind: "asc" } }),
    getFormatCtx(),
  ]);
  const links = await prisma.invoiceItem.findMany({
    where: {
      sourceKey: { in: records.map(b => "bookingBill:" + b.id) },
      invoice: { status: { not: "Cancelled" } },
    },
    select: { sourceKey: true, invoice: { select: { id: true, code: true } } },
  });
  const invoices = new Map(links.map(line => [line.sourceKey, line.invoice]));
  const label = (kind: string) => bookingTypes[kind as keyof typeof bookingTypes] ?? kind;
  const counts = groups.map(g => ({ value: g.kind, label: label(g.kind), count: g._count }));
  const all = counts.reduce((sum, group) => sum + group.count, 0);
  const total = input.kind ? counts.find(group => group.value === input.kind)?.count ?? 0 : all;
  return Response.json({
    tabs: [{ value: "", label: "All", count: all }, ...counts],
    total, currency: ctx.symbol, canDelete: MANAGER_ROLES.includes(user.role ?? ""),
    rows: records.map(b => ({
      invoice: invoices.get("bookingBill:" + b.id) ?? null,
      billCode: b.bill?.code ?? null, issuedAt: dt(b.bill?.issuedAt),
      id: b.id, code: b.code, kind: b.room || label(b.kind),
      resident: b.resident?.name ?? "-", unit: b.unit?.unitNumber ?? b.resident?.unit?.unitNumber ?? "-",
      startAt: dt(b.bill?.startAt ?? b.startAt), endAt: dt(b.bill?.endAt ?? b.endAt),
      duration: duration(b.bill?.startAt ?? b.startAt, b.bill?.endAt ?? b.endAt),
      hourlyRate: b.bill?.hourlyRate == null ? "-" : money(b.bill.hourlyRate, ctx),
      status: b.status, updatedAt: b.updatedAt,
      amount: b.amount === null ? "Not set" : money(b.amount, ctx),
      value: b.amount?.toNumber() ?? null,
    })),
  });
});

const version = z.object({
  id: z.string().min(1),
  updatedAt: z.string().datetime(),
});
const update = version.extend({
  amount: z.number().min(0).max(999999999999.99).multipleOf(0.01),
});

async function lockUninvoicedBooking(tx: Prisma.TransactionClient, id: string, updatedAt: string) {
  const [row] = await tx.$queryRaw<{ updatedAt: Date }[]>`
    SELECT "updatedAt" FROM "AmenityBooking" WHERE id = ${id} FOR UPDATE
  `;
  if (!row || row.updatedAt.getTime() !== Date.parse(updatedAt)) {
    throw new HttpError(409, "Booking changed or deleted. Refresh and try again.");
  }
  const linked = await tx.invoiceItem.findFirst({
    where: { sourceKey: "bookingBill:" + id, invoice: { status: { not: "Cancelled" } } },
    select: { invoice: { select: { code: true } } },
  });
  if (linked) throw new HttpError(409, "Booking already included in invoice " + linked.invoice.code);
}

export const PATCH = handle(async (req: Request) => {
  const user = await requireBilling();
  assertPageAction({ user: user }, "booking-bills", "edit");
  const { id, updatedAt, amount } = update.parse(await req.json());
  await prisma.$transaction(async tx => {
    await lockUninvoicedBooking(tx, id, updatedAt);
    await tx.amenityBooking.update({ where: { id }, data: { amount } });
  });
  await writeAccessLog(user.name ?? "Unknown", `Set booking ${id} amount to ${amount}`, clientIp(req));
  return Response.json({ ok: true });
});

export const DELETE = handle(async (req: Request) => {
  const user = await requireBilling(MANAGER_ROLES);
  assertPageAction({ user: user }, "booking-bills", "delete");
  const { id, updatedAt } = version.parse(await req.json());
  const bill = await prisma.$transaction(async tx => {
    await lockUninvoicedBooking(tx, id, updatedAt);
    const removed = await tx.bookingBill.delete({ where: { bookingId: id } });
    await tx.amenityBooking.update({ where: { id }, data: { amount: null } });
    return removed;
  });
  await writeAccessLog(user.name ?? "Unknown", `Deleted booking bill ${bill.code} for booking ${id}`, clientIp(req));
  return Response.json({ ok: true });
});
