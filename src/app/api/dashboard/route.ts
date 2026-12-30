import { activeVisitorPassWhere } from "@/lib/visitor-dashboard";
import { activeVipVisitorRows, vipRequestWhere } from "@/lib/server/vip-list";
import { billingMonth } from "@/lib/server/invoice-bills";
import { chargeCategory, chargeMonth, utilityChargeNames } from "@/lib/server/invoice-list-charges";
import { NextResponse } from "next/server";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { money, num } from "@/lib/server/format";
import { serviceRequestScope } from "@/lib/service-permissions";
import { getFormatCtx } from "@/lib/server/crud";

export const dynamic = "force-dynamic";

type Dated = { amount: unknown; date: Date };

/** Sums amounts per calendar month for the given month keys (YYYY-MM). */
function byMonth(rows: Dated[], months: string[]) {
  const totals = Object.fromEntries(months.map((m) => [m, 0]));
  for (const r of rows) {
    const key = dayjs(r.date).format("YYYY-MM");
    if (key in totals) totals[key] += Math.round(num(r.amount as any) * 100);
  }
  for (const month of months) totals[month] /= 100;
  return totals;
}

const pctDiff = (now: number, before: number) => (before === 0 ? (now > 0 ? 100 : 0) : Math.round(((now - before) / before) * 100));

async function visitorPanel(session: Awaited<ReturnType<typeof requireSession>>, now: Date) {
  const [pending, activePasses, vipVisitors] = await Promise.all([
    session.user.permissions?.includes("visitors") ? prisma.visitorApproval.count({ where: { status: "Pending" } }) : 0,
    session.user.permissions?.includes("visitors") ? prisma.visitorPass.findMany({
      where: activeVisitorPassWhere(now),
      select: { id: true, code: true, visitorName: true, phone: true, type: true, validFrom: true,
        hostUnit: { select: { unitNumber: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }) : [],
    session.user.permissions?.includes("visitors") ? activeVipVisitorRows(session) : [],
  ]);
  return {
    queues: { visitorApprovalsPending: pending },
    visitorActivity: {
      activeCount: activePasses.length + vipVisitors.length,
      activeVisitors: [
        ...activePasses.map(pass => ({
          id: "pass:" + pass.id, passNo: pass.code, name: pass.visitorName,
          phone: pass.phone ?? "-", host: pass.hostUnit?.unitNumber ?? "-",
          date: dayjs(pass.validFrom).format("YYYY-MM-DD"), type: pass.type,
          href: "/dashboard/visitors/registration/" + pass.id,
        })),
        ...vipVisitors.map(visit => ({
          id: "vip:" + visit.id, passNo: visit.code, name: visit.visitorName ?? "-",
          phone: "-", host: visit.destination ?? "-", date: visit.requestDateTime.slice(0, 10),
          type: "VIP Visitor", href: "/dashboard/visitors/vip-visitor/" + visit.id,
        })),
      ],
    },
  };
}

export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const now = dayjs();
  if (new URL(req.url).searchParams.get("view") === "active-visitors") {
    if (!session.user.permissions?.includes("visitors")) throw new HttpError(403, "Visitor permission required");
    return NextResponse.json(await visitorPanel(session, now.toDate()));
  }
  const can = (permission: string) => session.user.permissions?.includes(permission) === true;
  const serviceScope = { ...serviceRequestScope(session), category: { not: "VIP-Visitor" } };
  const startOfMonth = now.startOf("month").toDate();
  const startOfLastMonth = now.subtract(1, "month").startOf("month").toDate();
  const since12 = now.subtract(11, "month").startOf("month").toDate();
  const months12 = Array.from({ length: 12 }, (_, i) => now.subtract(11 - i, "month").format("YYYY-MM"));
  const months6 = months12.slice(-6);

  const todayStart = now.startOf("day").toDate();
  const tomorrowStart = now.add(1, "day").startOf("day").toDate();

  const [
    activeResidents, newResidentsThisMonth, newResidentsLastMonth,
    openMaintenance, urgentMaintenance,
    types, invoices, utilityRows, maintenanceRows, parkingRows, lateRows, payments, expenses, invoiceStatuses,
    unitStatuses, maintRecent, ctx,
    panel, visitorApprovalsRequestedToday, visitorsCheckedInToday, passCount, vipCount,
  ] = await Promise.all([
    can("residents") ? prisma.resident.count({ where: { status: "Active" } }) : 0,
    can("residents") ? prisma.resident.count({ where: { createdAt: { gte: startOfMonth } } }) : 0,
    can("residents") ? prisma.resident.count({ where: { createdAt: { gte: startOfLastMonth, lt: startOfMonth } } }) : 0,
    prisma.maintenanceRequest.count({ where: { ...serviceScope, status: { in: ["Open", "Pending", "In Progress"] } } }),
    prisma.maintenanceRequest.count({ where: { ...serviceScope, status: { in: ["Open", "Pending", "In Progress"] }, priority: { in: ["High", "Urgent"] } } }),
    utilityChargeNames(prisma),
    can("billing") ? prisma.invoice.findMany({ where: { OR: [{ issueDate: { gte: since12 } }, { dueDate: { gte: since12 } }, { createdAt: { gte: since12 } }], status: { not: "Cancelled" } }, select: { amount: true, issueDate: true, createdAt: true, items: { select: { sourceKey: true, description: true, unitPrice: true, quantity: true } } } }) : [],
    can("billing") ? prisma.utilityBill.findMany({ where: { status: { not: "Cancelled" }, dueDate: { gte: since12 } }, select: { amount: true, dueDate: true, month: true } }) : [],
    can("billing") ? prisma.maintenanceFee.findMany({ where: { status: { not: "Cancelled" }, dueDate: { gte: since12 } }, select: { amount: true, dueDate: true, month: true } }) : [],
    can("billing") ? prisma.parkingFee.findMany({ where: { status: { not: "Cancelled" }, date: { gte: since12 } }, select: { amount: true, date: true } }) : [],
    can("billing") ? prisma.lateFee.findMany({ where: { status: { not: "Cancelled" }, createdAt: { gte: since12 } }, select: { amount: true, createdAt: true } }) : [],
    can("billing") ? prisma.payment.findMany({ where: { date: { gte: since12 }, status: "Completed" }, select: { amount: true, date: true } }) : [],
    can("billing") ? prisma.expense.findMany({ where: { date: { gte: since12 }, status: { not: "Cancelled" } }, select: { amount: true, date: true, category: true } }) : [],
    can("billing") ? prisma.invoice.findMany({ select: { status: true, dueDate: true } }) : [],
    can("property") ? prisma.unit.groupBy({ by: ["status"], _count: { _all: true } }) : [],
    prisma.maintenanceRequest.findMany({ where: { ...serviceScope, createdAt: { gte: startOfLastMonth } }, select: { status: true, createdAt: true } }),
    getFormatCtx(),
    visitorPanel(session, now.toDate()),
    can("visitors") ? prisma.visitorApproval.count({ where: { requestedAt: { gte: todayStart, lt: tomorrowStart } } }) : 0,
    can("visitors") ? prisma.visitor.count({ where: { checkIn: { gte: todayStart, lte: now.toDate() } } }) : 0,
    session.user.permissions?.includes("visitors") ? prisma.visitorPass.count() : 0,
    can("visitors") ? prisma.vipVisitor.count({ where: vipRequestWhere(session) }) : 0,
  ]);

  const totalUnits = unitStatuses.reduce((sum, group) => sum + group._count._all, 0);
  const occupiedUnits = unitStatuses.find(group => group.status === "Occupied")?._count._all ?? 0;
  const maintThisMonth = maintRecent.filter(row => row.createdAt >= startOfMonth).length;
  const maintLastMonth = maintRecent.length - maintThisMonth;
  const unpaidInvoices = invoiceStatuses.filter(row => row.status === "Unpaid");
  const overdue = unpaidInvoices.filter((i) => i.dueDate < todayStart).length;
  const occupancy = totalUnits ? Math.round((occupiedUnits / totalUnits) * 100) : 0;

  // The chart stacks categories. Count linked fees only in their source lists,
  // and reserve the invoice segment for amounts outside those categories.
  const utilities = [...utilityRows];
  const maintFees = [...maintenanceRows];
  const parkingFees = [...parkingRows];
  const lateFees = [...lateRows];
  const inv = byMonth(invoices.map(invoice => {
    let remainder = invoice.amount;
    for (const item of invoice.items) {
      // Booking charges are counted in the invoice segment, with no separate chart series.
      if (item.sourceKey?.startsWith("bookingBill:")) continue;
      const amount = item.unitPrice.mul(item.quantity);
      const category = chargeCategory(item.description, types);
      if (item.sourceKey || category) remainder = remainder.sub(amount);
      if (item.sourceKey) continue;
      if (category === "maintenance-fees") maintFees.push({ amount, dueDate: invoice.issueDate, month: chargeMonth(item.description, invoice.issueDate) });
      if (category === "utility-bills") utilities.push({ amount, dueDate: invoice.issueDate, month: chargeMonth(item.description, invoice.issueDate) });
      if (category === "parking-fees") parkingFees.push({ amount, date: invoice.issueDate });
      if (category === "late-fees") lateFees.push({ amount, createdAt: invoice.createdAt });
    }
    return { amount: remainder, date: invoice.issueDate };
  }), months12);
  const monthlyBill = (bill: { month: string; dueDate: Date; amount: unknown }) => {
    const month = billingMonth(bill.month)?.key;
    return { amount: bill.amount, date: month ? dayjs(month + "-01").toDate() : bill.dueDate };
  };
  const utl = byMonth(utilities.map(monthlyBill), months12);
  const mf = byMonth(maintFees.map(monthlyBill), months12);
  const other = byMonth(
    [...parkingFees, ...lateFees.map((l) => ({ amount: l.amount, date: l.createdAt }))],
    months12
  );
  const income = byMonth(payments, months6);
  const expenseGroup = (cats: string[] | null) =>
    byMonth(expenses.filter((e) => (cats ? cats.includes(e.category) : !["Maintenance", "Utilities", "Salaries", "Marketing"].includes(e.category))), months12);
  const exp = {
    maintenance: expenseGroup(["Maintenance"]),
    utilities: expenseGroup(["Utilities"]),
    salary: expenseGroup(["Salaries"]),
    marketing: expenseGroup(["Marketing"]),
    other: expenseGroup(null),
  };
  const expense = byMonth(expenses, months6);

  const statusCounts = { Paid: 0, Pending: 0, Overdue: 0, Cancelled: 0 };
  for (const i of invoiceStatuses) {
    if (i.status === "Paid") statusCounts.Paid++;
    else if (i.status === "Cancelled") statusCounts.Cancelled++;
    else if (i.dueDate < todayStart) statusCounts.Overdue++;
    else statusCounts.Pending++;
  }

  // Revenue = completed payments received in the month
  const thisMonth = now.format("YYYY-MM");
  const lastMonth = now.subtract(1, "month").format("YYYY-MM");
  const revenueNow = income[thisMonth] ?? 0;
  const revenueBefore = byMonth(payments, [lastMonth])[lastMonth];

  // Maintenance efficiency = share of the month's (non-cancelled) requests that are completed
  const completionRate = (from: Date, to?: Date) => {
    const rows = maintRecent.filter((m) => m.createdAt >= from && (!to || m.createdAt < to) && m.status !== "Cancelled");
    return rows.length ? Math.round((rows.filter((m) => m.status === "Completed").length / rows.length) * 1000) / 10 : null;
  };
  const efficiencyNow = completionRate(startOfMonth);
  const efficiencyBefore = completionRate(startOfLastMonth, startOfMonth);

  return NextResponse.json({
    generatedAt: now.toISOString(),
    visitorActivity: { ...panel.visitorActivity, totalVisits: passCount + vipCount },
    queues: panel.queues,
    today: {
      visitorApprovalsRequested: visitorApprovalsRequestedToday,
      visitorsCheckedIn: visitorsCheckedInToday,
    },
    unitStatus: Object.fromEntries(unitStatuses.map((u) => [u.status, u._count._all])),
    reports: {
      occupancy: { rate: totalUnits ? Math.round((occupiedUnits / totalUnits) * 1000) / 10 : 0, occupied: occupiedUnits, total: totalUnits },
      revenue: { value: money(revenueNow, ctx), diff: pctDiff(revenueNow, revenueBefore) },
      efficiency: {
        rate: efficiencyNow,
        diff: efficiencyNow != null && efficiencyBefore != null ? Math.round((efficiencyNow - efficiencyBefore) * 10) / 10 : null,
      },
    },
    stats: {
      occupancy_rate: { value: `${occupancy}%`, diff: 0, description: `${occupiedUnits} of ${totalUnits} units occupied` },
      pending_payments: { value: String(unpaidInvoices.length), diff: 0, description: `${overdue} overdue` },
      maintenance_tickets: {
        value: String(openMaintenance),
        diff: pctDiff(maintThisMonth, maintLastMonth),
        description: `${urgentMaintenance} high priority, ${openMaintenance - urgentMaintenance} normal`,
      },
      active_residents: {
        value: String(activeResidents),
        diff: pctDiff(newResidentsThisMonth, newResidentsLastMonth),
        description: `${newResidentsThisMonth} new this month`,
      },
    },
    billingData: months12.map((m) => ({
      name: dayjs(`${m}-01`).format("MMM"),
      bills: inv[m],
      utilities: utl[m],
      maintenance: mf[m],
      other: other[m],
    })),
    financeData: months6.map((m) => ({ name: dayjs(`${m}-01`).format("MMM"), income: income[m], expense: expense[m] })),
    expenseData: months12.map((m) => ({
      name: dayjs(`${m}-01`).format("MMM"),
      maintenance: exp.maintenance[m],
      utilities: exp.utilities[m],
      salary: exp.salary[m],
      marketing: exp.marketing[m],
      other: exp.other[m],
    })),
    invoiceStatus: Object.entries(statusCounts).map(([name, value]) => ({ name, value })),
  });
});
