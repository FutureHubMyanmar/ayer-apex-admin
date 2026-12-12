import { NextResponse } from "next/server";
import type { Dayjs } from "dayjs";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { getFormatCtx } from "@/lib/server/crud";
import { money, num } from "@/lib/server/format";
import { canManageServices } from "@/lib/service-permissions";

export const dynamic = "force-dynamic";

type Row = Record<string, string | number>;

const lastMonths = (n: number) => Array.from({ length: n }, (_, i) => dayjs().subtract(i, "month").startOf("month"));
const inMonth = (m: Dayjs) => ({ gte: m.toDate(), lt: m.add(1, "month").toDate() });
const reportDates = (start: Dayjs, end = start) => ({
  periodStart: start.format("YYYY-MM-DD"),
  periodEnd: end.format("YYYY-MM-DD"),
});
const monthDates = (month: Dayjs) => reportDates(month, month.endOf("month"));
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : "0%");

async function occupancy(): Promise<Row[]> {
  const dates = reportDates(dayjs());
  const buildings = await prisma.building.findMany({ include: { units: { select: { status: true } } }, orderBy: { name: "asc" } });
  return buildings.map((b) => {
    const total = b.units.length;
    const occupied = b.units.filter((u) => u.status === "Occupied").length;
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

async function maintenance(): Promise<Row[]> {
  const ctx = await getFormatCtx();
  const rows: Row[] = [];
  for (const m of lastMonths(6)) {
    const [requests, orders] = await Promise.all([
      prisma.maintenanceRequest.findMany({ where: { date: inMonth(m) }, select: { status: true, cost: true } }),
      prisma.workOrder.findMany({ where: { date: inMonth(m) }, select: { status: true, cost: true } }),
    ]);
    const all = [...requests, ...orders];
    const open = all.filter((r) => !["Completed", "Cancelled"].includes(r.status)).length;
    rows.push({
      id: m.format("YYYY-MM"),
      ...monthDates(m),
      code: `MNT-${m.format("YYYYMM")}`,
      title: `Maintenance Summary · ${requests.length} requests, ${orders.length} work orders`,
      period: m.format("MMM YYYY"),
      cost: money(all.reduce((s, r) => s + num(r.cost), 0), ctx),
      status: all.length === 0 ? "No Activity" : open ? "Pending" : "Completed",
    });
  }
  return rows;
}

async function parking(): Promise<Row[]> {
  const slots = await prisma.parkingSlot.findMany({ select: { zone: true, type: true, status: true } });
  const zones = Array.from(new Set(slots.map((s) => s.zone))).sort();
  const today = dayjs();
  const period = today.format("MMM YYYY");
  const dates = reportDates(today);
  const rows: Row[] = zones.map((zone) => {
    const z = slots.filter((s) => s.zone === zone);
    const occupied = z.filter((s) => s.status === "Occupied").length;
    return {
      id: zone,
      ...dates,
      code: `PRK-${zone.replace(/\W+/g, "").toUpperCase()}`,
      title: `${zone} Parking Usage`,
      period,
      totalSlots: z.length,
      occupied,
      status: z.length && occupied / z.length >= 0.85 ? "High Demand" : "Normal",
    };
  });
  const guestSlots = slots.filter((s) => s.type === "Guest").length;
  const activeGuests = await prisma.guestParking.count({ where: { status: "Active" } });
  rows.push({
    id: "guest",
    ...dates,
    code: "PRK-GUEST",
    title: "Guest Parking Activity",
    period,
    totalSlots: guestSlots,
    occupied: activeGuests,
    status: guestSlots && activeGuests / guestSlots >= 0.85 ? "High Demand" : "Normal",
  });
  return rows;
}

async function payment(): Promise<Row[]> {
  const ctx = await getFormatCtx();
  const rows: Row[] = [];
  const sum = (xs: { amount: unknown }[]) => xs.reduce((s, x) => s + num(x.amount as any), 0);
  for (const m of lastMonths(3)) {
    const range = inMonth(m);
    const closed = m.add(1, "month").isBefore(dayjs());
    const groups: [string, { amount: unknown; status: string }[]][] = [
      ["Invoice Collection", await prisma.invoice.findMany({ where: { issueDate: range, status: { not: "Cancelled" } }, select: { amount: true, status: true } })],
      ["Maintenance Fee Collection", await prisma.maintenanceFee.findMany({ where: { dueDate: range }, select: { amount: true, status: true } })],
      ["Utility Bills Payment", await prisma.utilityBill.findMany({ where: { dueDate: range }, select: { amount: true, status: true } })],
      ["Late Fees Report", await prisma.lateFee.findMany({ where: { createdAt: range }, select: { amount: true, status: true } })],
      ["Parking Fees", await prisma.parkingFee.findMany({ where: { date: range }, select: { amount: true, status: true } })],
    ];
    for (const [title, items] of groups) {
      rows.push({
        id: `${title}-${m.format("YYYY-MM")}`,
        ...monthDates(m),
        code: `PAY-${m.format("YYYYMM")}-${title.split(" ")[0].toUpperCase()}`,
        title,
        period: m.format("MMM YYYY"),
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
  for (const m of lastMonths(6)) {
    const [visitors, deliveries] = await Promise.all([
      prisma.visitor.findMany({ where: { checkIn: inMonth(m) }, select: { unit: { select: { unitNumber: true } } } }),
      prisma.delivery.count({ where: { arrival: inMonth(m) } }),
    ]);
    const counts = new Map<string, number>();
    for (const v of visitors) {
      const key = v.unit?.unitNumber ?? "-";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const top = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
    rows.push({
      id: `visitors-${m.format("YYYY-MM")}`,
      ...monthDates(m),
      code: `VIS-${m.format("YYYYMM")}`,
      title: "Monthly Visitor Log",
      period: m.format("MMMM YYYY"),
      totalVisitors: visitors.length,
      mostVisited: top ? top[0] : "-",
      status: m.isSame(dayjs(), "month") ? "Ongoing" : "Generated",
    });
    rows.push({
      id: `deliveries-${m.format("YYYY-MM")}`,
      ...monthDates(m),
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

const REPORTS: Record<string, () => Promise<Row[]>> = { occupancy, maintenance, parking, payment, visitor };

export const GET = handle(async (_req: Request, { params }: { params: { type: string } }) => {
  const session = await requireSession();
  if (params.type === "maintenance" && (!canManageServices(session) || !session.user.permissions?.includes("reports"))) throw new HttpError(403, "Maintenance reporting permission required");
  const report = REPORTS[params.type];
  if (!report) throw new HttpError(404, `Unknown report "${params.type}"`);
  return NextResponse.json(await report());
});
