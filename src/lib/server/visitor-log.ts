import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { appDayjs, formatAppTime } from "@/lib/date-time";
import { validCalendarDate } from "@/lib/admin-ui/visitor-pass-create";
import { HttpError } from "./session";

// Apply ordering and pagination after merging both sources so a page has one global order.
const log = Prisma.sql`
  SELECT v.id, 'visitor' AS kind, v.name, v.code, v.status, v."checkIn" AS instant,
    concat_ws(' · ', nullif(v.type, ''), nullif(nullif(v.purpose, '-'), '')) AS description,
    coalesce(u."unitNumber", '-') AS unit
  FROM "Visitor" v LEFT JOIN "Unit" u ON u.id = v."unitId"
  UNION ALL
  SELECT d.id, 'delivery', d.company, d.code, d.status, d.arrival,
    concat_ws(' · ', nullif(d.item, ''), nullif(d.gate, '')), coalesce(u."unitNumber", '-')
  FROM "Delivery" d LEFT JOIN "Unit" u ON u.id = d."unitId"
`;

type LogEntry = {
  id: string; kind: "visitor" | "delivery"; name: string; code: string;
  unit: string; description: string; status: string; instant: Date;
};

export async function visitorLogOptions() {
  const [options] = await prisma.$queryRaw<{ name: string[]; unit: string[]; status: string[] }[]>`
    SELECT array_agg(DISTINCT name) AS name, array_agg(DISTINCT unit) AS unit,
      array_agg(DISTINCT status) AS status FROM (${log}) AS entries`;
  return { name: options.name ?? [], unit: options.unit ?? [], status: options.status ?? [] };
}

export async function visitorLog(params: URLSearchParams) {
  const take = Number(params.get("take") ?? DEFAULT_PAGE_SIZE), skip = Number(params.get("skip") ?? 0);
  const start = params.get("start"), end = params.get("end");
  if (!Number.isInteger(take) || take < 1 || take > 250 || !Number.isSafeInteger(skip) || skip < 0 ||
      (start && !validCalendarDate(start)) || (end && !validCalendarDate(end))) {
    throw new HttpError(400, "Invalid page or date");
  }
  const filters: Prisma.Sql[] = [];
  if (params.get("tab") === "checked-in") filters.push(Prisma.sql`kind = 'visitor' AND status = 'Checked In'`);
  if (params.get("tab") === "deliveries") filters.push(Prisma.sql`kind = 'delivery'`);
  if (params.get("name")) filters.push(Prisma.sql`name = ${params.get("name")}`);
  if (params.get("status")) filters.push(Prisma.sql`status = ${params.get("status")}`);
  if (params.get("unit")) filters.push(Prisma.sql`unit = ${params.get("unit")}`);
  if (start) filters.push(Prisma.sql`instant >= ${appDayjs(start).toDate()} AT TIME ZONE 'UTC'`);
  if (end) filters.push(Prisma.sql`instant < ${appDayjs(end).add(1, "day").toDate()} AT TIME ZONE 'UTC'`);
  const q = params.get("q")?.trim();
  if (q) filters.push(Prisma.sql`strpos(lower(concat_ws(' ', name, unit, code)), lower(${q})) > 0`);
  const where = filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, " AND ")}` : Prisma.empty;
  const records = await prisma.$queryRaw<LogEntry[]>`
    SELECT * FROM (${log}) AS entries ${where}
    ORDER BY instant DESC, kind DESC, id DESC LIMIT ${take + 1} OFFSET ${skip}`;
  return {
    next: records.length > take ? skip + take : null,
    rows: records.slice(0, take).map(({ instant, ...row }) => ({
      ...row, time: formatAppTime(instant, "HH:mm") + " MMT",
    })),
  };
}
