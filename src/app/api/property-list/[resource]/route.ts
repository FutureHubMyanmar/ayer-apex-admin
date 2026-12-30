import { nativeScope, nativeScreen, legacyNativeRow } from "@/lib/server/native-modules";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { appISOString } from "@/lib/date-time";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, HttpError, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

// Every SQL identifier comes from this fixed catalog. Values are bound separately.
const lists = {
  buildings: {
    fields: ["code", "name", "status"], facets: ["name", "id"], sorts: ["code", "floors", "units", "status"],
    order: "name, id",
    metadata: Prisma.sql`SELECT id, name, status FROM "Building"`,
    rows: Prisma.sql`SELECT id, code, name, status, color, "createdAt",
      (SELECT count(*)::int FROM "Floor" WHERE "buildingId" = b.id) floors,
      (SELECT count(*)::int FROM "Unit" WHERE "buildingId" = b.id) units FROM "Building" b`,
  },
  floors: {
    fields: ["code", "building", "floor", "type", "status"], facets: ["building", "floor", "type"],
    sorts: ["floor", "building", "units", "type"], order: "building, level, id",
    metadata: Prisma.sql`SELECT f.id, f.level, b.name building, f.name floor, f.type,
      CASE WHEN EXISTS (SELECT 1 FROM "Unit" WHERE "floorId" = f.id) THEN 'Active' ELSE 'Empty' END status
      FROM "Floor" f JOIN "Building" b ON b.id = f."buildingId"`,
    rows: Prisma.sql`SELECT f.id, f.code, f.level, f."createdAt", b.name building, f.name floor, f.type,
      CASE f.type WHEN 'Premium' THEN 'violet' WHEN 'Commercial' THEN 'orange' ELSE 'blue' END color,
      count(u.id)::int units, CASE WHEN count(u.id) > 0 THEN 'Active' ELSE 'Empty' END status
      FROM "Floor" f JOIN "Building" b ON b.id = f."buildingId"
      LEFT JOIN "Unit" u ON u."floorId" = f.id GROUP BY f.id, b.name`,
  },
  units: {
    fields: ["code", "floor", "building", "type", "resident", "status"], facets: ["id", "type", "floor"],
    sorts: ["code", "floor", "type", "status"], order: "code, id",
    metadata: Prisma.sql`SELECT u.id, u."unitNumber" code, u.status, coalesce(t.name, '-') type,
      coalesce(f.level::text, '-') floor FROM "Unit" u LEFT JOIN "Floor" f ON f.id = u."floorId"
      LEFT JOIN "UnitType" t ON t.id = u."unitTypeId"`,
    rows: Prisma.sql`SELECT u.id, u."unitNumber" code, u."unitNumber", u.status, u."createdAt",
      coalesce(t.name, '-') type, f.level, coalesce(f.level::text, '-') floor, coalesce(b.name, fb.name, '-') building,
      CASE u.status WHEN 'Occupied' THEN 'blue' WHEN 'Available' THEN 'green' ELSE 'orange' END color,
      coalesce((SELECT r.name FROM "Resident" r WHERE r."unitId" = u.id AND r.status = 'Active'
        ORDER BY r."createdAt" LIMIT 1), '-') resident
      FROM "Unit" u LEFT JOIN "Floor" f ON f.id = u."floorId"
      LEFT JOIN "Building" b ON b.id = u."buildingId" LEFT JOIN "Building" fb ON fb.id = f."buildingId"
      LEFT JOIN "UnitType" t ON t.id = u."unitTypeId"`,
  },
  facilities: {
    fields: ["code", "name", "location", "status"], facets: ["name", "location"],
    sorts: ["name", "location", "status"], order: "name, id",
    metadata: Prisma.sql`SELECT id, name, coalesce(location, '-') location, status FROM "Facility"`,
    rows: Prisma.sql`SELECT id, code, name, coalesce(location, '-') location, status, color, "createdAt",
      coalesce("openingTime", '-') "openingTime", coalesce("closeTime", '-') "closeTime",
      coalesce(capacity::text || ' Persons', '-') capacity, coalesce(remark, '') remark FROM "Facility"`,
  },
};

export const GET = handle(async (request: Request, context: { params: Promise<{ resource: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("property");
  const { resource } = params;
  if (!Object.hasOwn(lists, resource)) throw new HttpError(404, "Unknown property list");
  const def = getResource(resource);
  assertCan(def, session, "read");
  if (def.where || def.whereForSession) throw new HttpError(403, "Scoped resource");
  const spec = lists[resource as keyof typeof lists];
  const query = new URL(request.url).searchParams;
  const policy = await nativeScope(resource, session);
  if (policy) {
    const screen = await nativeScreen(policy, query.get("export") === "1");
    const rows = screen.rows.map((row) => legacyNativeRow(resource, row));
    if (query.has("directory")) return NextResponse.json(rows.slice(0, 100));
    if (query.has("metadata")) {
      const counts: Record<string, number> = Object.create(null);
      for (const row of rows) counts[row._raw.status] = (counts[row._raw.status] ?? 0) + 1;
      return NextResponse.json({
        total: rows.length,
        counts,
        options: Object.fromEntries(
          spec.facets.map((k) => [k, [...new Set(rows.map((r) => r._raw[k]).filter((v) => v != null))]]),
        ),
      });
    }
    const q = query.get("q")?.trim().toLowerCase();
    const filtered = rows.filter(
      (row) =>
        (!q || Object.values(row._raw).some((v) => String(v).toLowerCase().includes(q))) &&
        [...spec.facets, "status"].every((k) => !query.get(k) || String(row._raw[k]) === query.get(k)),
    );
    const page = Math.max(1, Number(query.get("page")) || 1);
    return NextResponse.json({
      total: filtered.length,
      rows: filtered.slice((page - 1) * DEFAULT_PAGE_SIZE, page * DEFAULT_PAGE_SIZE),
    });
  }
  const order = Prisma.raw(spec.order);
  if (resource === "units" && query.has("directory")) {
    const units = await prisma.unit.findMany({
      orderBy: { unitNumber: "asc" }, take: 100,
      select: {
        id: true, unitNumber: true, status: true, createdAt: true,
        building: { select: { name: true } }, unitType: { select: { name: true } },
        floor: { select: { name: true, building: { select: { name: true } } } },
      },
    });
    return NextResponse.json(units.map(u => ({
      id: u.id, unitNumber: u.unitNumber, code: u.unitNumber, status: u.status,
      building: u.building?.name ?? u.floor?.building?.name ?? "-", floorName: u.floor?.name ?? "-",
      type: u.unitType?.name ?? "-", _raw: { createdAt: appISOString(u.createdAt) },
    })));
  }
  if (query.has("metadata")) {
    const records = await prisma.$queryRaw<Record<string, string>[]>`${spec.metadata} ORDER BY ${order}`;
    const counts: Record<string, number> = Object.create(null);
    for (const row of records) counts[row.status] = (counts[row.status] ?? 0) + 1;
    const options = Object.fromEntries(spec.facets.map(key => [key, [...new Set(records.map(r => r[key]))]]));
    return NextResponse.json({ total: records.length, counts, options });
  }

  const conditions: Prisma.Sql[] = [];
  for (const key of [...spec.facets, "status"]) {
    const value = query.get(key);
    if (value) conditions.push(Prisma.sql`${Prisma.raw(key)} = ${value}`);
  }
  const term = query.get("q")?.trim().toLocaleLowerCase();
  if (term) {
    const matches = spec.fields.map(key => Prisma.sql`strpos(lower(${Prisma.raw(key)}), ${term}) > 0`);
    conditions.push(Prisma.sql`(${Prisma.join(matches, " OR ")})`);
  }
  const start = query.get("start"), end = query.get("end");
  for (const date of [start, end]) {
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, "Invalid date");
  }
  if (start) conditions.push(Prisma.sql`"createdAt" >= ${start}::date - interval '6 hours 30 minutes'`);
  if (end) conditions.push(Prisma.sql`"createdAt" < ${end}::date + interval '17 hours 30 minutes'`);
  const where = conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;
  const key = spec.sorts.find(k => k === query.get("sort"));
  const numeric = key === "units" || key === "floors" || (resource === "units" && key === "floor");
  const direction = query.get("dir") === "desc" ? "DESC" : "ASC";
  const sort = key ? Prisma.raw(`${numeric && key === "floor" ? "level" : key}${numeric ? "" : ' COLLATE "C"'} ${direction}, ${spec.order}`) : Prisma.sql`"createdAt" DESC, id DESC`;
  const page = Math.max(1, Math.min(10000000, parseInt(query.get("page") ?? "", 10) || 1));
  const size = Math.max(1, Math.min(100, parseInt(query.get("size") ?? "", 10) || DEFAULT_PAGE_SIZE));
  const [result] = await prisma.$queryRaw<{ total: number; rows: Record<string, unknown>[] }[]>`
    WITH filtered AS NOT MATERIALIZED (SELECT * FROM (${spec.rows}) list ${where}),
    page AS (SELECT * FROM filtered ORDER BY ${sort} LIMIT ${size} OFFSET ${(page - 1) * size})
    SELECT (SELECT count(*)::int FROM filtered) total, coalesce(json_agg(page), '[]') rows FROM page`;
  const rows = result.rows.map(({ createdAt, level, ...row }) => ({
    ...row, ...(resource === "units" ? { floor: level ?? "-" } : {}), _raw: {},
  }));
  return NextResponse.json({ total: result.total, rows });
});
