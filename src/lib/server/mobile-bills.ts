import {visibleResidentInvoices} from "./invoice-source-visibility";
import { residentModuleRows,visibleMobileUtilities,mobileModuleWhere } from "@/lib/server/native-modules";
import type { MobileResident } from "./mobile-auth";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { getFormatCtx } from "@/lib/server/crud";
import { d, money, num } from "@/lib/server/format";
import { HttpError } from "@/lib/server/session";
import { linkedSources, requireStandaloneBill } from "./invoice-bills";

export type BillKind = "invoice" | "maintenance-fee" | "utility-bill";
export const BILL_KINDS: BillKind[] = ["invoice", "maintenance-fee", "utility-bill"];

const OPEN = ["Unpaid", "Overdue", "Partial"];

/**
 * All bills of a unit for the mobile app: anything still open, plus the last 12 months of
 * paid ones. A bill with a payment waiting for the office to confirm shows "Pending Review".
 */
export async function unitBills(unitId: string,resident:Pick<MobileResident,"id"|"roleId">) {
  const since = dayjs().subtract(12, "month").toDate();
  const recentOrOpen = (dateField: string) => ({ unitId, OR: [{ status: { in: OPEN } }, { [dateField]: { gte: since } }], NOT: { status: "Cancelled" } });
  const paymentIds=await mobileModuleWhere("payments",resident,prisma,["amount"]);
  const paymentSafe=paymentIds?{payments:{none:{status:{in:["Completed","Pending"]},id:{notIn:paymentIds.in}}}}:{};
  const pending = { where: { status: "Pending" }, select: { id: true } };
  const [invoices, fees, utilities, ctx, linked] = await Promise.all([
    prisma.invoice.findMany({
      where: {...recentOrOpen("issueDate"),...paymentSafe},
      include: { items: true, payments: { where: { status: { in: ["Completed", "Pending"] } }, select: { amount: true, status: true } } },
      orderBy: { dueDate: "desc" },
    }),
    prisma.maintenanceFee.findMany({ where: {...recentOrOpen("dueDate"),...paymentSafe}, include: { payments: pending }, orderBy: { dueDate: "desc" } }),
    prisma.utilityBill.findMany({ where: {...recentOrOpen("dueDate"),...paymentSafe}, include: { type: true, payments: pending }, orderBy: { dueDate: "desc" } }),
    getFormatCtx(),
    linkedSources(prisma, unitId),
  ]);

  const today = dayjs().startOf("day");
  const status = (s: string, dueDate: Date, pendingReview: boolean) =>
    s === "Paid" ? "Paid" : pendingReview ? "Pending Review" : dayjs(dueDate).isBefore(today) ? "Overdue" : s;

  const bills = [
    ...(await visibleResidentInvoices(resident,unitId,invoices)).map((i) => {
      const paid = i.payments.filter((p) => p.status === "Completed").reduce((s, p) => s + num(p.amount), 0);
      const due = Math.max(num(i.amount) - paid, 0);
      return {
        kind: "invoice" as BillKind,
        id: i.id,
        code: i.code,
        title: i.note || "Invoice",
        period: dayjs(i.issueDate).format("MMM YYYY"),
        dueDate: d(i.dueDate),
        amount: num(i.amount),
        balance: i.status === "Paid" ? 0 : due,
        status: status(i.status, i.dueDate, i.payments.some((p) => p.status === "Pending")),
        items: i.items.map((it) => ({ description: it.description, quantity: it.quantity, amount: money(num(it.unitPrice) * it.quantity, ctx) })),
      };
    }),
    ...(await residentModuleRows("maintenance-fees",resident,fees,["amount","month","due-date"])).filter(f => !linked.has("maintenanceFee:" + f.id)).map((f) => ({
      kind: "maintenance-fee" as BillKind,
      id: f.id,
      code: f.code,
      title: "Maintenance fee",
      period: f.month,
      dueDate: d(f.dueDate),
      amount: num(f.amount),
      balance: f.status === "Paid" ? 0 : num(f.amount),
      status: status(f.status, f.dueDate, f.payments.length > 0),
      items: [] as { description: string; quantity: number; amount: string }[],
    })),
    ...(await visibleMobileUtilities(resident,utilities)).filter(u => !linked.has("utilityBill:" + u.id)).map((u) => ({
      kind: "utility-bill" as BillKind,
      id: u.id,
      code: u.code,
      title: u.type?.name ?? "Utility bill",
      period: u.month,
      dueDate: d(u.dueDate),
      amount: num(u.amount),
      balance: u.status === "Paid" ? 0 : num(u.amount),
      status: status(u.status, u.dueDate, u.payments.length > 0),
      items: u.reading != null ? [{ description: `Meter reading: ${u.reading}`, quantity: 1, amount: money(u.amount, ctx) }] : [],
    })),
  ]
    .map((b) => ({ ...b, amountText: money(b.amount, ctx), balanceText: money(b.balance, ctx) }))
    .sort((a, b) => (a.status === "Paid" ? 1 : 0) - (b.status === "Paid" ? 1 : 0) ||
      b.dueDate.localeCompare(a.dueDate) || a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));

  const totalDue = bills.filter((b) => b.status !== "Paid").reduce((s, b) => s + b.balance, 0);
  return { currency: ctx, totalDue, totalDueText: money(totalDue, ctx), bills };
}

/** Loads one open bill of the unit, so a resident can only pay their own bills. */
export async function findUnitBill(unitId: string, kind: BillKind, id: string,resident:Pick<MobileResident,"id"|"roleId">) {
  const paymentIds=await mobileModuleWhere("payments",resident,prisma,["amount"]);
  const where = { id, unitId,...(paymentIds && {payments:{none:{id:{notIn:paymentIds.in},status:{in:["Completed","Pending"]}}}}) };
  const bill =
    kind === "invoice"
      ? await prisma.invoice.findFirst({ where })
      : kind === "maintenance-fee"
        ? await prisma.maintenanceFee.findFirst({ where })
        : await prisma.utilityBill.findFirst({ where,include:{type:true} });
  if (!bill || (kind === "maintenance-fee" && !(await residentModuleRows("maintenance-fees",resident,[bill],["amount"])).length)) throw new HttpError(404, "Bill not found");
  if(kind==="invoice" && !(await visibleResidentInvoices(resident,unitId,[bill])).length) throw new HttpError(404,"Bill not found");
  if(kind==="utility-bill" && !(await visibleMobileUtilities(resident,[bill])).length) throw new HttpError(404,"Bill not found");
  await requireStandaloneBill(prisma, kind, id);
  if (bill.status === "Paid" || bill.status === "Cancelled") throw new HttpError(400, "This bill is already settled");
  return bill;
}
