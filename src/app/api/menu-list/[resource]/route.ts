import { metadataProjection } from "@/lib/server/menu-metadata";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getResource, getFormatCtx, assertCan, serializeRow } from "@/lib/server/crud";
import { handle, requireSession, HttpError } from "@/lib/server/session";
import { menuSpecs } from "@/lib/menu-list-specs";
import { DEMO_UTILITY_BILL_PREFIX } from "@/lib/utility-bills";
import { menuSelect } from "@/lib/server/menu-select";
import { filterMenuRows } from "@/lib/server/menu-filter";
import type { Row } from "@/lib/server/resources/types";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request, { params }: { params: { resource: string } }) => {
  const session = await requireSession();
  const resource = params.resource;
  if (!Object.hasOwn(menuSpecs, resource)) throw new HttpError(404, "Unknown list");
  const spec = menuSpecs[resource];
  const def = getResource(resource);
  assertCan(def, session, "read");
  const serviceBill = resource === "internet-bills" || resource === "entertainment-bills";
  const format = () => ["invoice", "payment", "utilityBill", "maintenanceFee", "expense", "financialReport",
    "lateFee", "refund", "maintenanceRequest", "workOrder", "unitType", "utilityBillType"].includes(def.model)
    ? getFormatCtx() : { symbol: "", position: "before" as const };
  const query = new URL(request.url).searchParams;
  if (resource === "residents" && query.get("scope") === "directory") {
    const data = await prisma.resident.findMany({
      where: { ...def.where, ...def.whereForSession?.(session) }, take: 100, orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, moveInDate: true, status: true,
        residentType: { select: { name: true } }, unit: { select: { unitNumber: true, building: { select: { name: true } },
          floor: { select: { building: { select: { name: true } } } } } } },
    });
    const ctx = await format();
    const rows = data.map(record => {
      const { id, name, code, moveInDate, status, residentType, unit, building } = serializeRow(def, record, ctx);
      return { id, name, code, moveInDate, status, residentType, unit, building, _raw: {} };
    });
    return NextResponse.json({ rows, total: rows.length });
  }
  const metadata = query.has("metadata");
  const page = Math.max(1, Math.min(10000000, parseInt(query.get("page") ?? "", 10) || 1));
  const take = Math.min(100, Math.max(1, parseInt(query.get("size") ?? "", 10) || 5));
  const skip = (page - 1) * take;
  const where: Row = { ...def.where, ...def.whereForSession?.(session) };
  if (resource === "maintenance-requests") where.AND = [...[where.AND ?? []].flat(), { category: { not: "VIP-Visitor" } }];
  if (resource === "utility-bills" && query.get("scope") === "sample") where.code = { startsWith: DEMO_UTILITY_BILL_PREFIX };
  if (resource === "work-orders" && query.get("request")) where.requestId = query.get("request");
  const delegate = (prisma as any)[def.model];
  const include = def.includeForSession?.(session) ?? def.include;
  const orderBy = [def.orderBy ?? { createdAt: "desc" }].flat().concat({ id: "asc" });
  if (metadata && !spec.meta.length) return NextResponse.json({ rows: [], total: 0 });
  const projection = metadata && metadataProjection(resource, def.model);
  if (projection) {
    const data: Row[] = await delegate.findMany({ where, orderBy, select: projection.select });
    return NextResponse.json({ total: data.length, rows: projection.map ? data.map(projection.map) : data });
  }
  const select = menuSelect(def.model, include);
  const args = { where, orderBy, ...select };
  // Push ordinary equality filters down without changing computed billing or pass statuses.
  const direct = ["work-orders", "maintenance-requests", "staff", "residents", "move-requests",
    "payments", "complaints", "documents", "notices", "broadcasts", "feedback", "users", "access-logs",
    "preventive-tasks", "gym-bookings", "pool-bookings", "meeting-bookings", "bbq-bookings", "event-bookings"];
  if (!metadata && direct.includes(resource)) {
    const status = query.get("f.status") || (spec.tab === "status" ? query.get("tab") : null);
    if (status) {
      where.AND = [...[where.AND ?? []].flat(), { status }];
      query.delete("f.status");
      if (spec.tab === "status" && query.get("tab") === status) query.delete("tab");
    }
  }
  const filtering = [...query.keys()].some(k => k.startsWith("f.") || ["q", "start", "end", "sort", "phone", "tab"].includes(k));

  // Ordinary navigation needs only one database page. Derived labels, calculated
  // statuses and formatted searches use the same serializers as detail views.
  if (!metadata && !filtering && !serviceBill) {
    const [records, total, ctx] = await Promise.all([
      delegate.findMany({ ...args, skip, take }), delegate.count({ where }), format(),
    ]);
    return NextResponse.json({ total, rows: records.map((row: Row) => serializeRow(def, row, ctx)) });
  }
  const [records, ctx] = await Promise.all([delegate.findMany(args) as Promise<Row[]>, format()]);
  const rows = records.map(row => serializeRow(def, row, ctx));
  if (metadata) {
    return NextResponse.json({ total: rows.length, rows: rows.map(row =>
      Object.fromEntries(spec.meta.map(field => [field, row[field]]))) });
  }
  if (serviceBill) {
    const tab = query.get("tab");
    query.delete("tab");
    const matched = filterMenuRows(rows, resource, query);
    const counts: Record<string, number> = Object.create(null);
    for (const row of matched) counts[row.status] = (counts[row.status] ?? 0) + 1;
    counts.All = matched.length;
    const selected = tab ? matched.filter(row => row.status === tab) : matched;
    return NextResponse.json({ total: selected.length, rows: selected.slice(skip, skip + take), counts });
  }
  const filtered = filterMenuRows(rows, resource, query);
  return NextResponse.json({ total: filtered.length, rows: filtered.slice(skip, skip + take) });
});
