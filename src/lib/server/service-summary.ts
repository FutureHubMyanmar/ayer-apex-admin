import { allowedIds, type LedgerScope } from "./billing-ledger";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { appDayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { HttpError } from "./session";

const statuses = ["Completed / Billed", "All", "Completed", "Billed", "Pending", "In Progress", "Done", "Rework Requested", "Cancelled", "Declined"] as const;
const date = z.string().date().regex(/^(19|20)/);
const filters = z.object({
  date_from: date, date_to: date,
  tower_id: z.string().max(100).default(""),
  service_type_id: z.string().max(200).default(""),
  status: z.enum(statuses).default(statuses[0]),
  months: z.string().max(480).optional(),
});

export function summaryPeriod(input: Record<string, string>) {
  if (input.month || input.year) {
    const month = z.string().regex(/^(19|20)\d\d-(0[1-9]|1[0-2])$/)
      .parse(input.year ? input.year + "-" + input.month?.padStart(2, "0") : input.month);
    input = { ...input, date_from: month + "-01", date_to: appDayjs(month + "-01").endOf("month").format("YYYY-MM-DD") };
  }
  const { date_from, date_to, tower_id, service_type_id, status, months } = filters.parse(input);
  const first = appDayjs(date_from).startOf("month");
  const count = appDayjs(date_to).startOf("month").diff(first, "month") + 1;
  if (date_from > date_to || count > 60) throw new HttpError(400, "Choose a valid range of up to 60 months.");
  const range = Array.from({ length: count }, (_, i) => first.add(i, "month").format("YYYY-MM"));
  const selected = months?.split(",");
  if (selected?.some(m => !range.includes(m))) throw new HttpError(400, "Selected months must be within the date range.");
  return { date_from, date_to, tower_id, service_type_id, status, months: selected ? range.filter(m => selected.includes(m)) : range };
}
type Period = ReturnType<typeof summaryPeriod>;

// The primary category is stored by name. RequestType.name is unique.
// Preserve historic requests even when their type or unit no longer exists.
const typeName = Prisma.sql`COALESCE(NULLIF(trim(t.category), ''), CASE
  WHEN r.category IN ('Appliance','Structural','Other','Plumbing','Electrical','HVAC','Pest Control') THEN 'Maintenance'
  WHEN r.category IN ('Cleaning','Laundry') THEN r.category ELSE 'Unclassified' END)`;

export async function summaryOptions(scope:LedgerScope={}) {
  const [towers, types] = await Promise.all([
    prisma.building.findMany({ where:{id: scope.buildings ? {in:scope.buildings} : undefined}, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.$queryRaw<{ id: string | null; name: string; type: string }[]>`
      SELECT t.id, r.category AS name, ${typeName} AS type
      FROM (SELECT name AS category FROM "RequestType" UNION SELECT category FROM "MaintenanceRequest" WHERE true ${allowedIds(Prisma.sql`id`,scope.requests)}) r
      LEFT JOIN "RequestType" t ON t.name = r.category
      WHERE lower(trim(r.category)) <> 'vip-visitor' ORDER BY type, name`,
  ]);
  const groups = [...new Set(types.map(t => t.type))].map(name => ({ id: "group:" + name, name }));
  const individual = types.flatMap(t => t.id ? [{ id: t.id, name: t.type + " · " + t.name }] : []);
  return { towers, serviceTypes: [...groups, ...individual], statuses: [...statuses] };
}

export type ServiceGroup = {
  month: string; towerId: string | null; tower: string; type: string; service: string;
  count: number; missing: number; amount: Prisma.Decimal; rate: Prisma.Decimal | null; statuses: string;
};

export function summaryQuery(period: Period,scope:LedgerScope={}) {
  const { date_from, date_to, tower_id, service_type_id: type, status } = period;
  const from = appDayjs(date_from).toDate();
  const until = appDayjs(date_to).add(1, "day").toDate();
  // Count each request once, even if it has multiple categories or work orders.
  // Mobile laundry and cleaning store the selected service as a [prefix].
  return Prisma.sql`
    SELECT to_char(r.date + interval '06:30', 'YYYY-MM') AS month, b.id AS "towerId",
      COALESCE(NULLIF(trim(b.name), ''), 'Unassigned') AS tower, ${typeName} AS type,
      COALESCE(CASE WHEN r.category IN ('Laundry','Cleaning') AND left(r.description, 1) = '['
        AND strpos(r.description, ']') BETWEEN 3 AND 62
        THEN NULLIF(trim(split_part(substr(r.description, 2), ']', 1)), '') END,
        NULLIF(trim(r.category), ''), 'Unspecified') AS service,
      count(*)::int AS count, (count(*) - count(r.cost))::int AS missing,
      COALESCE(sum(r.cost), 0) AS amount,
      CASE WHEN count(*) = count(r.cost) AND min(r.cost) = max(r.cost) THEN min(r.cost) END AS rate,
      string_agg(DISTINCT r.status, ', ' ORDER BY r.status) AS statuses
    FROM "MaintenanceRequest" r
    LEFT JOIN "Unit" u ON u.id = r."unitId"
    LEFT JOIN "Building" b ON b.id = u."buildingId"
    LEFT JOIN "RequestType" t ON t.name = r.category
    WHERE r.date >= (${from}::timestamptz AT TIME ZONE 'UTC') AND r.date < (${until}::timestamptz AT TIME ZONE 'UTC')
      AND lower(trim(COALESCE(r.category,''))) <> 'vip-visitor'
      ${allowedIds(Prisma.sql`r.id`,scope.requests)} ${allowedIds(Prisma.sql`b.id`,scope.buildings)} ${allowedIds(Prisma.sql`u.id`,scope.units)}
      ${tower_id ? Prisma.sql`AND b.id = ${tower_id}` : Prisma.empty}
      ${type.startsWith("group:") ? Prisma.sql`AND ${typeName} = ${type.slice(6)}` : type ? Prisma.sql`AND t.id = ${type}` : Prisma.empty}
      ${status === statuses[0] ? Prisma.sql`AND r.status IN ('Completed','Billed')` :
        status === "All" ? Prisma.empty : Prisma.sql`AND r.status = ${status}`}
    GROUP BY 1,2,3,4,5 ORDER BY 1,3,2,4,5`;
}

const totals = () => ({ count: 0, amount: new Prisma.Decimal(0), missing: 0 });
type Totals = ReturnType<typeof totals>;
type ServiceType = Totals & { services: ServiceGroup[] };
type Tower = Totals & { name: string; types: Map<string, ServiceType> };
type Month = Totals & { towers: Map<string | null, Tower> };

export function groupServices(months: string[], rows: ServiceGroup[]) {
  const result = new Map<string, Month>(months.map(month => [month, { ...totals(), towers: new Map() }]));
  for (const row of rows) {
    const month = result.get(row.month);
    if (!month) continue; // Non-contiguous month selections
    const tower: Tower = month.towers.get(row.towerId) ?? { ...totals(), name: row.tower, types: new Map() };
    month.towers.set(row.towerId, tower);
    const type: ServiceType = tower.types.get(row.type) ?? { ...totals(), services: [] };
    tower.types.set(row.type, type);
    type.services.push(row);
    for (const total of [type, tower, month]) {
      total.count += row.count;
      total.amount = total.amount.plus(row.amount);
      total.missing += row.missing;
    }
  }
  return result;
}

export async function serviceSummary(input: Record<string, string>,scope:LedgerScope={}) {
  const period = summaryPeriod(input);
  const [options, setting] = await Promise.all([
    period.tower_id || period.service_type_id ? summaryOptions(scope) : null,
    prisma.setting.findUnique({ where: { key: "currency-tax" }, select: { value: true } }),
  ]);
  const tower = period.tower_id ? options?.towers.find(t => t.id === period.tower_id)?.name : "All towers";
  const type = period.service_type_id ? options?.serviceTypes.find(t => t.id === period.service_type_id)?.name : "All service types";
  if (!tower || !type) throw new HttpError(400, "Unknown tower or service type.");
  const code = String((setting?.value as { currencyCode?: string } | null)?.currencyCode || "MMK");
  const rows = await prisma.$queryRaw<ServiceGroup[]>(summaryQuery(period,scope));
  return {
    period, tower, type, currency: /^[A-Z]{3}$/.test(code) ? code : "MMK",
    months: groupServices(period.months, rows), generatedAt: new Date(),
  };
}
