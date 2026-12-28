import { utilityReportIds,reportModuleWhere } from "./native-modules";
import type { Session } from "next-auth";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { canManageServices } from "@/lib/service-permissions";
import { allowedIds, billingLedger, type LedgerScope } from "./billing-ledger";
import { utilityChargeNames } from "./invoice-list-charges";
import { financialSummary, type LedgerRow } from "./management-finance";
import { HttpError } from "./session";

const filters = z.object({
  month: z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/),
  tower: z.string().max(100).default(""),
});

function ledger(from: Date, until: Date, end: string, tower: string,scope:LedgerScope) {
  const first = Prisma.sql`(${appDayjs(from).subtract(5, "month").toDate()} AT TIME ZONE 'UTC')`;
  const monthStart = Prisma.sql`(${from} AT TIME ZONE 'UTC')`;
  // Keep current invoices separate for category allocation. Earlier balances
  // only need an issue month and age. Cash is grouped by payment date.
  return prisma.$queryRaw<LedgerRow[]>`
    WITH ${billingLedger(until, tower, "",scope)}, lines AS (
      SELECT i.id, jsonb_agg(jsonb_build_object('description', x.description,
        'cents', x.quantity * x."unitPrice" * 100) ORDER BY x.id) AS items
      FROM issued i JOIN "InvoiceItem" x ON x."invoiceId" = i.id
      WHERE i."issueDate" >= ${monthStart} GROUP BY i.id
    ), grouped AS (
      SELECT CASE WHEN "issueDate" >= ${monthStart} THEN to_char("issueDate" + interval '06:30','YYYY-MM-DD')
                  WHEN "issueDate" >= ${first} THEN to_char("issueDate" + interval '06:30','YYYY-MM')
                  ELSE '' END AS day,
        CASE WHEN "issueDate" >= ${monthStart} THEN building END AS building,
        CASE WHEN remaining > 0 THEN ${end}::date - ("dueDate" + interval '06:30')::date END AS age,
        CASE WHEN "issueDate" >= ${monthStart} THEN category END AS category,
        CASE WHEN "issueDate" >= ${monthStart} AND key LIKE 'invoice:%' THEN key END AS invoice,
        sum(amount * 100)::float8 AS billed, sum(remaining * 100)::float8 AS remaining, count(*)::int AS count
      FROM balances WHERE "issueDate" >= ${first} OR remaining > 0
      GROUP BY 1,2,3,4,5, (remaining > 0)
    )
    SELECT day, building, age, category, billed, remaining, count, 0::float8 AS cash, items
    FROM grouped LEFT JOIN lines ON invoice = 'invoice:' || lines.id
    UNION ALL
    SELECT to_char(date + interval '06:30','YYYY-MM'), NULL, NULL, NULL, 0, 0, 0, sum(amount * 100)::float8, NULL
    FROM payments WHERE status = 'Completed' AND date >= ${first} AND date < (${until} AT TIME ZONE 'UTC') GROUP BY 1`;
}

type Traffic = { day: string; checkIns: number; checkOuts: number; passes: number; deliveries: number };

function traffic(from: Date, until: Date, tower: string,scope:LedgerScope) {
  const start = Prisma.sql`(${from} AT TIME ZONE 'UTC')`;
  const cutoff = Prisma.sql`(${until} AT TIME ZONE 'UTC')`;
  return prisma.$queryRaw<Traffic[]>`
    WITH events AS (
      SELECT "checkIn" AS dt, "unitId", 'entry' AS kind FROM "Visitor"
        WHERE "checkIn" >= ${start} AND "checkIn" < ${cutoff} AND status <> 'Cancelled'
      UNION ALL SELECT "checkOut", "unitId", 'exit' FROM "Visitor"
        WHERE "checkOut" >= ${start} AND "checkOut" < ${cutoff} AND status <> 'Cancelled'
      UNION ALL SELECT "validFrom", "hostUnitId", 'pass' FROM "VisitorPass"
        WHERE "validFrom" >= ${start} AND "validFrom" < ${cutoff} AND status NOT IN ('Cancelled','Rejected','Revoked')
      UNION ALL SELECT arrival, "unitId", 'delivery' FROM "Delivery"
        WHERE arrival >= ${start} AND arrival < ${cutoff} AND status <> 'Cancelled'
    )
    SELECT to_char(dt + interval '06:30','YYYY-MM-DD') AS day,
      count(*) FILTER (WHERE kind='entry')::int AS "checkIns",
      count(*) FILTER (WHERE kind='exit')::int AS "checkOuts",
      count(*) FILTER (WHERE kind='pass')::int AS passes,
      count(*) FILTER (WHERE kind='delivery')::int AS deliveries
    FROM events
    LEFT JOIN "Unit" u ON u.id = events."unitId" WHERE true ${allowedIds(Prisma.sql`u.id`,scope.units)} ${allowedIds(Prisma.sql`u."buildingId"`,scope.buildings)} ${tower ? Prisma.sql`AND u."buildingId" = ${tower}` : Prisma.empty}
    GROUP BY 1 ORDER BY 1`;
}

export async function reportScope(session: Session, input: Record<string, string>, now = appDayjs()) {
  if (!session.user.active || !session.user.permissions?.includes("reports")) throw new HttpError(403, "Reports permission required");
  const { month, tower } = filters.parse(input);
  const start = appDayjs(month + "-01");
  if (start.isAfter(now)) throw new HttpError(400, "Choose the current month or an earlier month.");
  const last = start.isSame(now, "month") ? now : start.endOf("month");
  const end = last.format("YYYY-MM-DD");
  const from = start.toDate(), until = last.add(1, "millisecond").toDate();
  const [buildingPolicy,unitPolicy,feePolicy,latePolicy]=await Promise.all([
    reportModuleWhere("buildings",session,["name"],input.export==="1"),reportModuleWhere("units",session,["building-id","unit-number"],input.export==="1"),
    reportModuleWhere("maintenance-fees",session,["amount","due-date","month","unit-id"],input.export==="1"),reportModuleWhere("late-fees",session,["amount","invoice-id"],input.export==="1")
  ]);
  const [invoices,payments,utilities]=await Promise.all([reportModuleWhere("invoices",session,["amount","issue-date","due-date","items","unit-id"],input.export==="1"),reportModuleWhere("payments",session,["amount","date"],input.export==="1"),utilityReportIds(session,input.export==="1")]);
  const scope:LedgerScope={invoices:invoices.id?.in,payments:payments.id?.in,utilities,buildings:buildingPolicy.id?.in,units:unitPolicy.id?.in,fees:feePolicy.id?.in,late:latePolicy.id?.in};
  const buildings = await prisma.building.findMany({ where:buildingPolicy, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const selected = new Map(buildings.filter(b => !tower || b.id === tower).map(b => [b.id, b.name]));
  if (tower && !selected.size) throw new HttpError(400, "Unknown tower");
  return { tower, last, end, start, from, until, buildings, selected,scope };
}

export async function managementReport(session: Session, input: Record<string, string>, now = appDayjs()) {
  const { tower, last, end, start, from, until, buildings, selected,scope } = await reportScope(session, input, now);
  const [currency, rows, types, units, requests, visits, preventiveSchedules] = await Promise.all([
    prisma.setting.findUnique({ where: { key: "currency-tax" }, select: { value: true } }),
    ledger(from, until, end, tower,scope),
    utilityChargeNames(prisma),
    prisma.unit.groupBy({ by: ["buildingId", "status"], where: {id:scope.units ? {in:scope.units} : undefined, buildingId: tower || (scope.buildings ? {in:scope.buildings} : undefined) }, _count: true }),
    canManageServices(session) ? prisma.maintenanceRequest.groupBy({
      by: ["category", "status"], _count: true, _sum: { cost: true },
      where: {...await reportModuleWhere("maintenance-requests",session,["category","date","cost"]), category: { not: "VIP-Visitor" }, date: { gte: from, lt: until },
        status: { notIn: ["Cancelled", "Declined"] }, unit: tower || scope.units || scope.buildings ? {id: scope.units ? {in:scope.units} : undefined,buildingId:tower || (scope.buildings ? {in:scope.buildings} : undefined)} : undefined },
    }) : null,
    traffic(from, until, tower,scope),
    canManageServices(session) && !tower
      ? prisma.preventiveTask.count({ where: { ...await reportModuleWhere("preventive-tasks",session,["next-due"]),nextDue: { gte: from, lt: until } } })
      : null,
  ]);
  const occupancy = new Map([...selected].map(([id,tower]) => [id, { tower, units: 0, occupied: 0, available: 0, other: 0 }]));
  for (const group of units) {
    const id = group.buildingId ?? "";
    const row = occupancy.get(id) ?? { tower: "Unassigned", units: 0, occupied: 0, available: 0, other: 0 };
    row.units += group._count;
    row[group.status === "Occupied" ? "occupied" : group.status === "Available" ? "available" : "other"] += group._count;
    occupancy.set(id, row);
  }
  const services = new Map<string, { category: string; requests: number; completed: number; awaitingApproval: number; open: number; cost: number }>();
  for (const group of requests ?? []) {
    const row = services.get(group.category) ?? { category: group.category, requests: 0, completed: 0, awaitingApproval: 0, open: 0, cost: 0 };
    row.requests += group._count;
    row[group.status === "Completed" ? "completed" : group.status === "Done" ? "awaitingApproval" : "open"] += group._count;
    row.cost += Math.round(Number(group._sum.cost) * 100);
    services.set(group.category, row);
  }
  const days = new Map(visits.map(v => [v.day, v]));
  return {
    buildings, end, generatedAt: now.toISOString(),
    currency: String((currency?.value as { currencyCode?: string } | null)?.currencyCode || "MMK"),
    ...financialSummary(rows, end, selected, types),
    occupancy: [...occupancy.values()],
    maintenance: requests ? [...services.values()].map(row => ({ ...row, cost: row.cost / 100 })).sort((a,b) => b.requests - a.requests) : null,
    preventiveSchedules,
    visitors: Array.from({ length: last.date() }, (_, i) => {
      const day = start.add(i, "day").format("YYYY-MM-DD");
      return days.get(day) ?? { day, checkIns: 0, checkOuts: 0, passes: 0, deliveries: 0 };
    }),
  };
}

export type ManagementReport = Awaited<ReturnType<typeof managementReport>>;
