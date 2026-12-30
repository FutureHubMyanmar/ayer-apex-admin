import {allowedInvoiceSources} from "@/lib/server/invoice-source-visibility";
import { utilityReportIds,reportModuleWhere } from "@/lib/server/native-modules";
import type { Session } from "next-auth";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { NextResponse } from "next/server";
import type { Dayjs } from "dayjs";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { getFormatCtx } from "@/lib/server/crud";
import { money, num } from "@/lib/server/format";
import { canReportServices } from "@/lib/service-permissions";

export const dynamic = "force-dynamic";

type Row = Record<string, string | number>;

function lastMonths(n: number) {
  const current = dayjs().startOf("month");
  return Array.from({ length: n }, (_, i) => current.subtract(i, "month"));
}
const inMonth = (m: Dayjs) => ({ gte: m.toDate(), lt: m.add(1, "month").toDate() });
// Months are newest first. Fetch each table once, then use the same half-open
// Myanmar calendar intervals for the individual report rows.
const windowFor = (months: Dayjs[]) => ({ gte: months[months.length - 1].toDate(), lt: inMonth(months[0]).lt });
const within = (date: Date, range: ReturnType<typeof inMonth>) => date >= range.gte && date < range.lt;
const reportDates = (start: Dayjs, end = start) => ({
  periodStart: start.format("YYYY-MM-DD"),
  periodEnd: end.format("YYYY-MM-DD"),
});
const monthDates = (month: Dayjs) => reportDates(month, month.endOf("month"));
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "0%");

async function occupancy(session:Session,page?: number): Promise<Row[]> {
  const [buildingWhere,unitWhere]=await occupancyScope(session);
  const dates = reportDates(dayjs());
  const buildings = await prisma.building.findMany({
    where:buildingWhere, select: { id: true, code: true, name: true, _count: { select: { units: {where:unitWhere} } } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    ...(page ? { skip: (page - 1) * DEFAULT_PAGE_SIZE, take: DEFAULT_PAGE_SIZE } : {}),
  });
  const counts = await prisma.unit.groupBy({
    by: ["buildingId"], where: { ...unitWhere, status: "Occupied", buildingId: { in: buildings.map(b => b.id) } },
    _count: { _all: true },
  });
  const occupiedByBuilding = new Map(counts.map(item => [item.buildingId, item._count._all]));
  return buildings.map((b) => {
    const total = b._count.units;
    const occupied = occupiedByBuilding.get(b.id) ?? 0;
    const rate = total ? occupied / total : 0;
    return {
      id: b.id,
      ...dates,
      code: `OCC-${b.code}`,
      title: `${b.name} Occupancy Status`,
      totalUnits: total,
      occupied,
      rate: pct(occupied, total),
      status: rate >= 0.9 ? "High" : rate >= 0.7 ? "Normal" : "Low",
    };
  });
}

async function maintenance(session:Session): Promise<Row[]> {
  const months = lastMonths(6);
  const date = windowFor(months);
  const [requests,orders]=await Promise.all([reportModuleWhere("maintenance-requests",session,["date","cost"]),reportModuleWhere("work-orders",session,["date","cost"])]);
  const select = { date: true, status: true, cost: true } as const;
  const [ctx, allRequests, allOrders] = await Promise.all([
    getFormatCtx(),
    prisma.maintenanceRequest.findMany({ where: { ...requests,date }, select }),
    prisma.workOrder.findMany({ where: { ...orders,date }, select }),
  ]);
  const rows: Row[] = [];
  for (const m of months) {
    const range = inMonth(m);
    const requests = allRequests.filter(r => within(r.date, range));
    const orders = allOrders.filter(r => within(r.date, range));
    const all = [...requests, ...orders];
    const open = all.filter((r) => !["Completed", "Cancelled"].includes(r.status)).length;
    rows.push({
      id: m.format("YYYY-MM"),
      ...monthDates(m),
      code: `MNT-${m.format("YYYYMM")}`,
      title: `Maintenance Summary · ${requests.length} requests, ${orders.length} work orders`,
      period: m.format("MMM YYYY"),
      requests: requests.length,
      orders: orders.length,
      cost: money(all.reduce((s, r) => s + num(r.cost), 0), ctx),
      status: all.length === 0 ? "No Activity" : open ? "Pending" : "Completed",
    });
  }
  return rows;
}

async function payment(session:Session): Promise<Row[]> {
  const months = lastMonths(3);
  const window = windowFor(months);
  const [feeWhere,lateWhere]=await Promise.all([reportModuleWhere("maintenance-fees",session,["amount","due-date"]),reportModuleWhere("late-fees",session,["amount"])]);
  const invoiceWhere=await reportModuleWhere("invoices",session,["amount","issue-date"]);
  const utilitiesAllowed=await utilityReportIds(session);
  const fields = { amount: true, status: true } as const;
  const [ctx, invoices, fees, utilities, lateFees, parking] = await Promise.all([
    getFormatCtx(),
    prisma.invoice.findMany({ where: { ...invoiceWhere,...allowedInvoiceSources(feeWhere.id?.in,lateWhere.id?.in,utilitiesAllowed), issueDate: window, status: { not: "Cancelled" } }, select: { ...fields, issueDate: true } }),
    prisma.maintenanceFee.findMany({ where: { ...feeWhere,dueDate: window }, select: { ...fields, dueDate: true } }),
    prisma.utilityBill.findMany({ where: {id:utilitiesAllowed?{in:utilitiesAllowed}:undefined,dueDate: window }, select: { ...fields, dueDate: true } }),
    prisma.lateFee.findMany({ where: { ...lateWhere,createdAt: window }, select: { ...fields, createdAt: true } }),
    prisma.parkingFee.findMany({ where: { date: window }, select: { ...fields, date: true } }),
  ]);
  const rows: Row[] = [];
  const sum = (xs: { amount: unknown }[]) => xs.reduce((s, x) => s + num(x.amount as any), 0);
  for (const m of months) {
    const range = inMonth(m);
    const dates = monthDates(m);
    const closed = m.add(1, "month").isBefore(dayjs());
    const groups: [string, { amount: unknown; status: string }[]][] = [
      ["Invoice Collection", invoices.filter(i => within(i.issueDate, range))],
      ["Maintenance Fee Collection", fees.filter(i => within(i.dueDate, range))],
      ["Utility Bills Payment", utilities.filter(i => within(i.dueDate, range))],
      ["Late Fees Report", lateFees.filter(i => within(i.createdAt, range))],
      ["Parking Fees", parking.filter(i => within(i.date, range))],
    ];
    for (const [title, items] of groups) {
      rows.push({
        id: `${title}-${m.format("YYYY-MM")}`,
        ...dates,
        code: `PAY-${m.format("YYYYMM")}-${title.split(" ")[0].toUpperCase()}`,
        title,
        period: m.format("MMM YYYY"),
        records: items.length,
        totalAmount: money(sum(items), ctx),
        collected: money(sum(items.filter((i) => i.status === "Paid")), ctx),
        status: closed ? "Closed" : "Ongoing",
      });
    }
  }
  return rows;
}

async function visitor(): Promise<Row[]> {
  const rows: Row[] = [];
  const months = lastMonths(6);
  const range = windowFor(months);
  const [visits, arrivals] = await Promise.all([
    prisma.visitor.findMany({ where: { checkIn: range }, select: { checkIn: true, unit: { select: { unitNumber: true } } } }),
    prisma.delivery.findMany({ where: { arrival: range }, select: { arrival: true } }),
  ]);
  for (const m of months) {
    const month = inMonth(m);
    const dates = monthDates(m);
    const visitors = visits.filter(v => v.checkIn && within(v.checkIn, month));
    const deliveries = arrivals.filter(d => within(d.arrival, month)).length;
    const counts = new Map<string, number>();
    for (const v of visitors) {
      const key = v.unit?.unitNumber ?? "-";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const top = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
    rows.push({
      id: `visitors-${m.format("YYYY-MM")}`,
      ...dates,
      code: `VIS-${m.format("YYYYMM")}`,
      title: "Monthly Visitor Log",
      period: m.format("MMMM YYYY"),
      totalVisitors: visitors.length,
      mostVisited: top ? top[0] : "-",
      status: m.isSame(dayjs(), "month") ? "Ongoing" : "Generated",
    });
    rows.push({
      id: `deliveries-${m.format("YYYY-MM")}`,
      ...dates,
      code: `DLV-${m.format("YYYYMM")}`,
      title: "Delivery Traffic",
      period: m.format("MMMM YYYY"),
      totalVisitors: deliveries,
      mostVisited: "Lobby",
      status: m.isSame(dayjs(), "month") ? "Ongoing" : "Generated",
    });
  }
  return rows;
}

const occupancyScope = (session:Session) => Promise.all([reportModuleWhere("buildings",session,["name"]),reportModuleWhere("units",session,["building-id"])]);
const REPORTS: Record<string, (session:Session) => Promise<Row[]>> = { occupancy, maintenance, payment, visitor };

export const GET = handle(async (_req: Request, context: { params: Promise<{ type: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("reports");
  if (params.type === "maintenance" && !canReportServices(session)) throw new HttpError(403, "Maintenance reporting permission required");
  const report = REPORTS[params.type];
  if (!Object.hasOwn(REPORTS,params.type)) throw new HttpError(404, `Unknown report "${params.type}"`);
  const paramsList = new URL(_req.url).searchParams;
  if (params.type === "occupancy" && paramsList.get("summary") === "1") {
    const [buildingWhere,unitWhere]=await occupancyScope(session);
    const buildingsAllowed = buildingWhere.id ?? {not:null};
    const [buildings, units, occupied, available] = await Promise.all([
      prisma.building.count({where:buildingWhere}),
      prisma.unit.count({ where: { ...unitWhere,buildingId: buildingsAllowed } }),
      prisma.unit.count({ where: { ...unitWhere,buildingId: buildingsAllowed, status: "Occupied" } }),
      prisma.unit.count({ where: { ...unitWhere,buildingId: buildingsAllowed, status: "Available" } }),
    ]);
    return NextResponse.json({ buildings, units, occupied, available });
  }
  const page = Math.max(1, parseInt(paramsList.get("page") ?? "", 10) || 1);
  if (params.type === "occupancy" && paramsList.has("page") && page <= 10000000 &&
      !["from", "to", "q", "sort"].some(key => paramsList.get(key))) {
    const [rows, total] = await Promise.all([occupancy(session,page), prisma.building.count({where:await reportModuleWhere("buildings",session,["name"])})]);
    return NextResponse.json({ rows, total });
  }
  const rows = await report(session);
  if (!paramsList.has("page")) return NextResponse.json(rows);
  const from = paramsList.get("from"), to = paramsList.get("to");
  const query = paramsList.get("q")?.trim().toLowerCase();
  const matched = rows.filter(row =>
    !(from && to && from > to) && (!from || row.periodEnd >= from) && (!to || row.periodStart <= to)
    && (!query || [row.code, row.title, row.period, row.status].some(v => String(v ?? "").toLowerCase().includes(query))));
  const key = paramsList.get("sort");
  if (key) {
    const sign = paramsList.get("direction") === "desc" ? -1 : 1;
    matched.sort((a, b) => a[key] < b[key] ? -sign : a[key] > b[key] ? sign : 0);
  }
  return NextResponse.json({ rows: matched.slice((page - 1) * DEFAULT_PAGE_SIZE, page * DEFAULT_PAGE_SIZE), total: matched.length });
});
