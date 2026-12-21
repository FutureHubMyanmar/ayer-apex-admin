import { appDayjs } from "@/lib/date-time";
import { Prisma } from "@prisma/client";
import { chargeName, duplicateCharge, isEvCharging } from "@/lib/invoice-charge";
import { HttpError } from "./session";
import type { Tx } from "./resources/types";

const months = "January February March April May June July August September October November December".split(" ");

export function billingMonth(value: string) {
  const parts = value.trim().toLowerCase().split(/[\s,./-]+/);
  if (parts.length !== 2) return;
  const [year, month] = /^\d{4}$/.test(parts[0]) ? parts : [parts[1], parts[0]];
  if (!/^\d{4}$/.test(year)) return;
  const index = /^\d{1,2}$/.test(month) ? Number(month) - 1 :
    months.findIndex(name => [name.toLowerCase(), name.slice(0, 3).toLowerCase()].includes(month));
  if (index < 0 || index > 11) return;
  return { key: year + "-" + String(index + 1).padStart(2, "0"), label: months[index].slice(0, 3) + " " + year };
}

export function matchesMonth(month: string, start: ReturnType<typeof appDayjs>) {
  return billingMonth(month)?.key === start.format("YYYY-MM");
}

export async function invoicedCharges(tx: Tx, unitId: string, issue: ReturnType<typeof appDayjs>, exceptId?: string) {
  const start = issue.startOf("month");
  const rows = await tx.invoice.findMany({
    where: { unitId, status: { not: "Cancelled" }, id: exceptId ? { not: exceptId } : undefined,
      OR: [
        { issueDate: { gte: start.toDate(), lt: start.add(1, "month").toDate() } },
        { note: "Monthly fee " + start.format("MMMM YYYY") },
        { items: { some: { sourceKey: { not: null }, description: { contains: " · " + start.format("MMM YYYY") + " · " } } } },
      ] },
    select: { issueDate: true, items: { select: { description: true, sourceKey: true } } },
  });
  const names = new Set<string>();
  for (const invoice of rows) {
    for (const item of invoice.items) {
      const generated = /^Monthly Maintenance Fee - .* \(([^)]+)\)$/.exec(item.description);
      const period = generated?.[1] ?? (item.sourceKey ? item.description.split(" · ")[1] : null);
      if (period ? matchesMonth(period, start) : appDayjs(invoice.issueDate).isSame(start, "month")) {
        names.add(chargeName(item.description));
      }
    }
  }
  return names;
}

type BookingCharge = {
  id: string; code: string; kind: string; room: string | null; residentId: string | null;
  amount: Prisma.Decimal; issuedAt: Date;
};

// Invoice writers already hold the unit lock. Lock the bookings too so a concurrent
// amount correction cannot change a charge between validation and invoice creation.
export async function outstandingBookings(tx: Tx, unitId: string, lock = false) {
  const bills = await tx.$queryRaw<BookingCharge[]>`
    SELECT b.id, bill.code, b.kind, b.room, b."residentId", b.amount, bill."issuedAt"
    FROM "BookingBill" bill JOIN "AmenityBooking" b ON b.id = bill."bookingId"
    LEFT JOIN "Resident" r ON r.id = b."residentId"
    WHERE COALESCE(b."unitId", r."unitId") = ${unitId}
      AND b.status IN ('Approved', 'Confirmed', 'Completed') AND b.amount > 0
      AND NOT EXISTS (
        SELECT 1 FROM "InvoiceItem" item JOIN "Invoice" i ON i.id = item."invoiceId"
        WHERE item."sourceKey" = 'bookingBill:' || b.id AND i.status <> 'Cancelled'
      )
    ORDER BY bill."issuedAt", b.id
    ${lock ? Prisma.sql`FOR UPDATE OF b` : Prisma.empty}
  `;
  return bills.filter(b => !isEvCharging(b.kind) && !isEvCharging(b.room ?? "")).map(b => ({
    sourceKey: "bookingBill:" + b.id, residentId: b.residentId,
    description: `Booking Fee - ${b.room || b.kind} · ${appDayjs(b.issuedAt).format("MMM YYYY")} · ${b.code}`,
    quantity: 1, unitPrice: Number(b.amount),
  }));
}

export async function currentBills(tx: Tx, unitId: string, now = appDayjs(), issue = now, exceptId?: string, lock = false) {
  if (!unitId) throw new HttpError(400, "Select a unit");
  const start = now.startOf("month");
  const period = { lt: start.add(1, "month").toDate() };
  const status = { in: ["Unpaid", "Overdue", "Partial"] };
  const where = { unitId, status, payments: { none: { status: "Pending" } } };
  const payments = { where: { status: "Completed" }, select: { amount: true } };
  const [fees, utilities, parking, late, bookings, claimed, prior] = await Promise.all([
    tx.maintenanceFee.findMany({ where, include: { payments } }),
    tx.utilityBill.findMany({ where, include: { payments, type: { select: { name: true } } } }),
    tx.parkingFee.findMany({ where: { vehicle: { unitId }, date: period, status }, include: { vehicle: { select: { plateNumber: true } } } }),
    tx.lateFee.findMany({ where: { invoice: { unitId, status: { not: "Cancelled" } }, createdAt: period, status }, include: { invoice: { select: { residentId: true } } } }),
    outstandingBookings(tx, unitId, lock),
    linkedSources(tx, unitId),
    invoicedCharges(tx, unitId, issue, exceptId),
  ]);
  const month = start.format("MMM YYYY");
  type Charge = { id: string; code: string; amount: unknown; payments?: { amount: unknown }[] };
  function line(kind: string, bill: Charge, label: string, month: string, residentId?: string | null) {
    const paid = bill.payments?.reduce((sum, p) => sum + Math.round(Number(p.amount) * 100), 0) ?? 0;
    return {
      sourceKey: kind + ":" + bill.id, description: `${label} · ${month} · ${bill.code}`, quantity: 1,
      unitPrice: (Math.round(Number(bill.amount) * 100) - paid) / 100, residentId,
    };
  }
  const cutoff = start.format("YYYY-MM");
  function monthly(kind: string, bill: Charge & { month: string }, label: string) {
    const date = billingMonth(bill.month);
    return date && date.key <= cutoff ? [line(kind, bill, label, date.label)] : [];
  }
  const items = [
    ...bookings,
    ...fees.flatMap(f => monthly("maintenanceFee", f, "Maintenance Fee")),
    ...utilities.filter(u => !isEvCharging(u.type?.name ?? "")).flatMap(u => monthly("utilityBill", u, (u.type?.name || "Utility") + " Bill")),
    ...parking.map(p => line("parkingFee", p, "Parking Fee " + p.vehicle?.plateNumber, appDayjs(p.date).format("MMM YYYY"))),
    ...late.map(l => line("lateFee", l, "Late Fee", appDayjs(l.createdAt).format("MMM YYYY"), l.invoice?.residentId)),
  ].filter(item => item.unitPrice > 0 && !claimed.has(item.sourceKey));
  return { month, items, blockedCharges: [...prior] };
}

export async function linkedSources(tx: Tx, unitId: string) {
  const rows = await tx.invoiceItem.findMany({
    where: { invoice: { unitId, status: { not: "Cancelled" } }, sourceKey: { not: null } },
    select: { sourceKey: true },
  });
  return new Set(rows.map(i => i.sourceKey));
}

export async function requireStandaloneBill(tx: Tx, kind: string, id: string) {
  if (kind === "invoice") return;
  const sourceKey = (kind === "maintenance-fee" ? "maintenanceFee:" : "utilityBill:") + id;
  const linked = await tx.invoiceItem.findFirst({
    where: { sourceKey, invoice: { status: { not: "Cancelled" } } },
    select: { invoice: { select: { code: true } } },
  });
  if (linked) throw new HttpError(409, "Pay this bill through invoice " + linked.invoice.code);
}

type StoredLine = { sourceKey?: string | null; description: string; quantity: number; unitPrice: unknown };

export async function checkSources(tx: Tx, unitId: string, residentId: string | null, items: StoredLine[], invoiceId?: string, issueDate?: Date) {
  const evLines = items.filter(item => isEvCharging(item.description));
  if (evLines.length) {
    // Allow existing historical lines to survive an unrelated invoice edit.
    const previous = invoiceId ? await tx.invoiceItem.findMany({ where: { invoiceId } }) : [];
    for (const item of evLines) {
      const index = previous.findIndex(line => line.description === item.description &&
        line.sourceKey === (item.sourceKey ?? null) && line.quantity === item.quantity &&
        Number(line.unitPrice) === Number(item.unitPrice));
      if (index < 0) throw new HttpError(400, "EV charging cannot be added to invoices.");
      previous.splice(index, 1);
    }
  }
  const sourced = items.filter(i => i.sourceKey);
  if (!unitId) return;
  // Serialize competing creates for the same unit, then recheck the actual balances.
  await tx.$queryRaw`SELECT id FROM "Unit" WHERE id = ${unitId} FOR UPDATE`;
  const issue = appDayjs(issueDate);
  const snapshot = invoiceId ? null : await currentBills(tx, unitId, appDayjs(), issue, undefined, true);
  const available = snapshot
    ? snapshot.items.filter(i => !i.residentId || i.residentId === residentId)
    : await tx.invoiceItem.findMany({ where: { invoiceId, invoice: { unitId } } });
  const byKey = new Map(available.map(i => [i.sourceKey, i]));
  for (const item of sourced) {
    const source = byKey.get(item.sourceKey!);
    if (!source || item.description !== source.description || item.quantity !== 1 || Number(item.unitPrice) !== Number(source.unitPrice)) {
      throw new HttpError(409, "A bill changed or is already invoiced. Reload the unit’s bills and try again.");
    }
    byKey.delete(item.sourceKey!);
  }
  const blocked = snapshot?.blockedCharges ?? await invoicedCharges(tx, unitId, issue, invoiceId);
  if (duplicateCharge(items, blocked)) {
    throw new HttpError(409, "This charge is already included or linked to a bill. Use the original invoice.");
  }
}

export async function markSources(tx: Tx, items: { sourceKey: string | null }[], paid: boolean) {
  const ids = (kind: string) => items.flatMap(i => i.sourceKey?.startsWith(kind + ":") ? [i.sourceKey.slice(kind.length + 1)] : []);
  const update = (kind: string) => ({
    where: { id: { in: ids(kind) }, status: { in: paid ? ["Unpaid", "Overdue", "Partial"] : ["Paid"] } },
    data: { status: paid ? "Paid" : "Unpaid" },
  });
  if (ids("maintenanceFee").length) await tx.maintenanceFee.updateMany(update("maintenanceFee"));
  if (ids("utilityBill").length) await tx.utilityBill.updateMany(update("utilityBill"));
  if (ids("parkingFee").length) await tx.parkingFee.updateMany(update("parkingFee"));
  if (ids("lateFee").length) await tx.lateFee.updateMany(update("lateFee"));
}
