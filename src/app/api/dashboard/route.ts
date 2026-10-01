import { NextResponse } from "next/server";
import dayjs from "dayjs";
import { prisma } from "@/lib/prisma";
import { handle, requireSession } from "@/lib/server/session";
import { num } from "@/lib/server/format";

export const dynamic = "force-dynamic";

type Dated = { amount: unknown; date: Date };

/** Sums amounts per calendar month for the given month keys (YYYY-MM). */
function byMonth(rows: Dated[], months: string[]) {
  const totals = Object.fromEntries(months.map((m) => [m, 0]));
  for (const r of rows) {
    const key = dayjs(r.date).format("YYYY-MM");
    if (key in totals) totals[key] += num(r.amount as any);
  }
  return totals;
}

const pctDiff = (now: number, before: number) => (before === 0 ? (now > 0 ? 100 : 0) : Math.round(((now - before) / before) * 100));

export const GET = handle(async () => {
  await requireSession();
  const now = dayjs();
  const startOfMonth = now.startOf("month").toDate();
  const startOfLastMonth = now.subtract(1, "month").startOf("month").toDate();
  const since12 = now.subtract(11, "month").startOf("month").toDate();
  const months12 = Array.from({ length: 12 }, (_, i) => now.subtract(11 - i, "month").format("YYYY-MM"));
  const months6 = months12.slice(-6);

  const [
    totalUnits, occupiedUnits, activeResidents, newResidentsThisMonth, newResidentsLastMonth,
    unpaidInvoices, openMaintenance, urgentMaintenance, maintThisMonth, maintLastMonth,
    invoices, utilities, maintFees, parkingFees, lateFees, payments, expenses, invoiceStatuses,
  ] = await Promise.all([
    prisma.unit.count(),
    prisma.unit.count({ where: { status: "Occupied" } }),
    prisma.resident.count({ where: { status: "Active" } }),
    prisma.resident.count({ where: { createdAt: { gte: startOfMonth } } }),
    prisma.resident.count({ where: { createdAt: { gte: startOfLastMonth, lt: startOfMonth } } }),
    prisma.invoice.findMany({ where: { status: "Unpaid" }, select: { dueDate: true } }),
    prisma.maintenanceRequest.count({ where: { status: { in: ["Open", "Pending", "In Progress"] } } }),
    prisma.maintenanceRequest.count({ where: { status: { in: ["Open", "Pending", "In Progress"] }, priority: { in: ["High", "Urgent"] } } }),
    prisma.maintenanceRequest.count({ where: { createdAt: { gte: startOfMonth } } }),
    prisma.maintenanceRequest.count({ where: { createdAt: { gte: startOfLastMonth, lt: startOfMonth } } }),
    prisma.invoice.findMany({ where: { issueDate: { gte: since12 }, status: { not: "Cancelled" } }, select: { amount: true, issueDate: true } }),
    prisma.utilityBill.findMany({ where: { dueDate: { gte: since12 } }, select: { amount: true, dueDate: true } }),
    prisma.maintenanceFee.findMany({ where: { dueDate: { gte: since12 } }, select: { amount: true, dueDate: true } }),
    prisma.parkingFee.findMany({ where: { date: { gte: since12 } }, select: { amount: true, date: true } }),
    prisma.lateFee.findMany({ where: { createdAt: { gte: since12 } }, select: { amount: true, createdAt: true } }),
    prisma.payment.findMany({ where: { date: { gte: since12 }, status: "Completed" }, select: { amount: true, date: true } }),
    prisma.expense.findMany({ where: { date: { gte: since12 }, status: { not: "Cancelled" } }, select: { amount: true, date: true, category: true } }),
    prisma.invoice.findMany({ select: { status: true, dueDate: true } }),
  ]);

  const overdue = unpaidInvoices.filter((i) => dayjs(i.dueDate).isBefore(now, "day")).length;
  const occupancy = totalUnits ? Math.round((occupiedUnits / totalUnits) * 100) : 0;

  const inv = byMonth(invoices.map((i) => ({ amount: i.amount, date: i.issueDate })), months12);
  const utl = byMonth(utilities.map((u) => ({ amount: u.amount, date: u.dueDate })), months12);
  const mf = byMonth(maintFees.map((m) => ({ amount: m.amount, date: m.dueDate })), months12);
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
    else if (dayjs(i.dueDate).isBefore(now, "day")) statusCounts.Overdue++;
    else statusCounts.Pending++;
  }

  return NextResponse.json({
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
