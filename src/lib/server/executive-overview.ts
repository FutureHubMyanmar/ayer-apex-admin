import { activeVisitorPassWhere } from "@/lib/visitor-dashboard";
import { activeVipStatus, vipRequestWhere } from "./vip-list";
import { Prisma } from "@prisma/client";
import type { Session } from "next-auth";
import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { canReadServices, serviceRequestScope } from "@/lib/service-permissions";

const filters = z.object({
  start: z.string().date(), end: z.string().date(),
  tower: z.string().max(100).default(""), floor: z.string().regex(/^(?:-?\d{1,6})?$/).default(""),
}).refine(v => v.start <= v.end, "Start date must precede the end date");

type Finance = { building: string | null; month: string; billed: number; collected: number; overdue: number; periodBilled: number; periodCollected: number };

export async function executiveOverview(session: Session, input: Record<string, string>, now = appDayjs()) {
  const { start, end, tower, floor } = filters.parse(input);
  const from = appDayjs(start).toDate();
  const until = appDayjs(end).add(1, "day").toDate();
  const today = now.startOf("day").toDate();
  const tomorrow = now.add(1, "day").startOf("day").toDate();
  const first = appDayjs(end).startOf("month").subtract(5, "month");
  const seriesStart = first.toDate();
  const scoped = !!(tower || floor);
  const unit = { buildingId: tower || undefined, floor: floor ? { level: Number(floor) } : undefined };
  const byUnit = scoped ? { unit: { is: unit } } : {};
  const visitors = session.user.permissions?.includes("visitors") ?? false;
  const byHost = scoped ? { hostUnit: { is: unit } } : {};
  const vip = { ...vipRequestWhere(session), ...byUnit };
  const services = canReadServices(session);
  const service = { ...serviceRequestScope(session), ...byUnit, category: { not: "VIP-Visitor" } };
  const period = { gte: from, lt: until };
  // Aggregate cash receipts separately from invoices so split payments never multiply billed amounts.
  // Prisma stores timestamp columns in UTC. Calendar buckets follow Myanmar local time.
  const finance = prisma.$queryRaw<Finance[]>`
    WITH invoices AS (
      SELECT i.id, i.amount, i."issueDate", i."dueDate", i.status, u."buildingId" AS building
      FROM "Invoice" i LEFT JOIN "Unit" u ON u.id=i."unitId"
      LEFT JOIN "Floor" f ON f.id=u."floorId"
      WHERE i.status <> 'Cancelled'
      ${tower ? Prisma.sql`AND u."buildingId"=${tower}` : Prisma.empty}
      ${floor ? Prisma.sql`AND f.level=${Number(floor)}` : Prisma.empty}
    ), payments AS (
      SELECT i.id, i.building, p.date, p.amount FROM "Payment" p JOIN invoices i ON i.id=p."invoiceId"
      WHERE p.status='Completed'
    ), ledger AS (
      SELECT building, "issueDate" AS dt, amount AS billed, 0 AS paid, 0 AS overdue
      FROM invoices WHERE "issueDate" >= LEAST(${seriesStart},${from}) AND "issueDate" < ${until}
      UNION ALL
      SELECT building, date, 0, amount, 0 FROM payments WHERE date >= LEAST(${seriesStart},${from}) AND date < ${until}
      UNION ALL
      SELECT i.building, NULL, 0, 0, greatest(i.amount-coalesce(p.total,0),0)
      FROM invoices i LEFT JOIN (SELECT id,sum(amount) total FROM payments GROUP BY id) p ON p.id=i.id
      WHERE i.status NOT IN ('Paid','Cancelled','Void') AND i."dueDate" < ${today}
    )
    SELECT building, coalesce(to_char(dt + interval '6 hours 30 minutes','YYYY-MM'),'') AS month,
      sum(billed)::float8 billed, sum(paid)::float8 collected, sum(overdue)::float8 overdue,
      coalesce(sum(billed) FILTER (WHERE dt >= ${from}),0)::float8 AS "periodBilled",
      coalesce(sum(paid) FILTER (WHERE dt >= ${from}),0)::float8 AS "periodCollected"
    FROM ledger GROUP BY 1,2`;

  const [buildings, floors, units, ledger, issues, backlog, arrivals, inside, waiting, preventive,
    passTotal, activePasses, vipTotal, openVip, checkInsToday, requestsToday,
    parking, charging, devices, hubs, bookings, settings] = await Promise.all([
    prisma.building.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.floor.findMany({ select: { buildingId: true, level: true, name: true }, orderBy: { level: "asc" } }),
    prisma.unit.findMany({ where: unit, select: { id: true, status: true, buildingId: true, unitNumber: true } }),
    finance,
    prisma.maintenanceRequest.groupBy({ by: ["unitId", "category"], where: { ...service, date: period, status: { notIn: ["Cancelled", "Declined"] } }, _count: true }),
    prisma.maintenanceRequest.groupBy({ by: ["priority"], where: { ...service, status: { in: ["Pending", "Open", "In Progress", "Rework Requested"] } }, _count: true }),
    visitors ? prisma.visitorPass.groupBy({ by: ["hostUnitId"], where: { invitedByResidentId: { not: null }, validFrom: period,
      status: { notIn: ["Cancelled", "Revoked", "Rejected"] }, ...byHost }, _count: true }) : [],
    visitors ? prisma.visitor.count({ where: { ...byUnit, checkIn: { lte: now.toDate() }, checkOut: null, status: { notIn: ["Checked Out", "Cancelled"] } } }) : null,
    visitors ? prisma.delivery.count({ where: { ...byUnit, status: "Arrived", departure: null } }) : null,
    services ? prisma.preventiveTask.count({ where: { status: "Scheduled", nextDue: { lt: today } } }) : null,
    visitors ? prisma.visitorPass.count({ where: byHost }) : 0,
    visitors ? prisma.visitorPass.count({ where: { ...byHost, ...activeVisitorPassWhere(now.toDate()) } }) : 0,
    visitors ? prisma.vipVisitor.count({ where: vip }) : 0,
    visitors ? prisma.vipVisitor.count({ where: { ...vip, status: activeVipStatus } }) : 0,
    visitors ? prisma.visitor.count({ where: { ...byUnit, checkIn: { gte: today, lte: now.toDate() } } }) : 0,
    visitors ? prisma.visitorApproval.count({ where: { ...byHost, requestedAt: { gte: today, lt: tomorrow } } }) : 0,
    prisma.parkingSlot.groupBy({ by: ["status"], _count: true }),
    prisma.evChargingBill.count({ where: { startTime: { lte: now.toDate() }, endTime: null, status: { notIn: ["Cancelled", "Completed"] } } }),
    prisma.aquaraDevice.groupBy({ by: ["available"], _count: true }),
    prisma.aquaraHub.aggregate({ _count: { _all: true, commissionedAt: true } }),
    prisma.amenityBooking.count({ where: { startAt: { gte: today, lt: tomorrow }, status: { notIn: ["Cancelled", "Rejected", "Declined"] } } }),
    prisma.setting.findUnique({ where: { key: "currency-tax" }, select: { value: true } }),
  ]);
  const columns = new Map(buildings.filter(b => !tower || b.id === tower).map(b => [b.id, {
    ...b, total: 0, occupied: 0, billed: 0, collected: 0, requests: 0, invitations: 0,
  }]));
  const unitMap = new Map(units.map(u => [u.id, u]));
  const statuses: Record<string, number> = {};
  for (const u of units) {
    statuses[u.status] = (statuses[u.status] ?? 0) + 1;
    const col = columns.get(u.buildingId ?? "");
    if (col) { col.total++; if (u.status === "Occupied") col.occupied++; }
  }
  const trend = Array.from({ length: 6 }, (_, i) => ({ month: first.add(i,"month").format("YYYY-MM"), billed: 0, collected: 0 }));
  let billed = 0, collected = 0, overdue = 0;
  for (const row of ledger) {
    billed += row.periodBilled; collected += row.periodCollected; overdue += row.overdue;
    const col = columns.get(row.building ?? "");
    if (col) { col.billed += row.periodBilled; col.collected += row.periodCollected; }
    const point = trend.find(p => p.month === row.month);
    if (point) { point.billed += row.billed; point.collected += row.collected; }
  }
  const topics = new Map<string, number>();
  for (const row of issues) {
    const col = columns.get(unitMap.get(row.unitId ?? "")?.buildingId ?? "");
    if (col) col.requests += row._count;
    topics.set(row.category, (topics.get(row.category) ?? 0) + row._count);
  }
  for (const row of arrivals) {
    const col = columns.get(unitMap.get(row.hostUnitId ?? "")?.buildingId ?? "");
    if (col) col.invitations += row._count;
  }
  const most = arrivals.sort((a,b) => b._count - a._count)[0];
  const total = (rows: { _count: number }[]) => rows.reduce((n,r) => n+r._count,0);
  return {
    generatedAt: now.toISOString(), buildings, floors, towers: [...columns.values()], statuses,
    total: units.length, occupied: statuses.Occupied ?? 0, billed, collected, overdue, trend,
    currency: String((settings?.value as { currencyCode?: string } | null)?.currencyCode || "MMK"),
    visitorHistory: passTotal + vipTotal, activeVisitors: activePasses + openVip, checkInsToday, requestsToday,
    services, visitors, inside, waiting, preventive, open: total(backlog),
    urgent: total(backlog.filter(b => ["High","Urgent"].includes(b.priority))),
    topic: [...topics.entries()].sort((a,b) => b[1]-a[1])[0] ?? null,
    busiest: most ? { unit: unitMap.get(most.hostUnitId ?? "")?.unitNumber, count: most._count } : null,
    parking: { total: total(parking), occupied: total(parking.filter(p => p.status === "Occupied")), available: total(parking.filter(p => p.status === "Available")) },
    devices: { total: total(devices), online: total(devices.filter(d => d.available)) },
    hubs: { total: hubs._count._all, paired: hubs._count.commissionedAt }, charging, bookings,
  };
}
export type ExecutiveData = Awaited<ReturnType<typeof executiveOverview>>;
