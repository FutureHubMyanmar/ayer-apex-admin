import {effectiveUtilityResource} from "@/lib/server/utility-module-partition";
import { nativeScope, nativeScreen, legacyNativeRow } from "@/lib/server/native-modules";
import { DEFAULT_PAGE_SIZE } from "@/lib/pagination";
import { invoiceListCharges } from "@/lib/server/invoice-list-charges";
import { addTaskPhotoLinks } from "@/lib/server/task-photo-links";
import { appDayjs } from "@/lib/date-time";
import { billingStatusWhere, pushMenuFilters } from "@/lib/server/menu-query";
import { userDirectory } from "@/lib/server/user-directory";
import { metadataProjection } from "@/lib/server/menu-metadata";
import { canReportServices } from "@/lib/service-permissions";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getResource, newestFirst, getFormatCtx, assertCan, serializeRow } from "@/lib/server/crud";
import { handle, requireSession, HttpError } from "@/lib/server/session";
import { menuSpecs } from "@/lib/menu-list-specs";
import { DEMO_UTILITY_BILL_PREFIX } from "@/lib/utility-bills";
import { menuSelect } from "@/lib/server/menu-select";
import { filterMenuRows } from "@/lib/server/menu-filter";
import type { Row } from "@/lib/server/resources/types";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request, context: { params: Promise<{ resource: string }> }) => {
  const params = await context.params;
  const session = await requireSession();
  const resource = params.resource;
  if (!Object.hasOwn(menuSpecs, resource)) throw new HttpError(404, "Unknown list");
  const spec = menuSpecs[resource];
  const def = await effectiveUtilityResource(getResource(resource));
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
  const take = Math.min(100, Math.max(1, parseInt(query.get("size") ?? "", 10) || DEFAULT_PAGE_SIZE));
  const skip = (page - 1) * take;
  const configured=await nativeScope(resource,session);
  if(configured) {
    const screen=await nativeScreen(configured,query.get("export")==="1");
    const visible=screen.rows.map(row=>legacyNativeRow(resource,row));
    if(metadata) return NextResponse.json({total:visible.length,rows:visible.map(row=>Object.fromEntries(spec.meta.filter(k=>Object.hasOwn(row._raw,k)).map(k=>[k,row._raw[k]])))});
    const rows=filterMenuRows(visible,resource,query);
    return NextResponse.json({total:rows.length,rows:rows.slice(skip,skip+take)});
  }
  if (resource === "users") return NextResponse.json(await userDirectory(query, skip, take));
  const where: Row = { ...def.where, ...def.whereForSession?.(session) };
  if (resource === "maintenance-requests") where.AND = [...[where.AND ?? []].flat(), { category: { not: "VIP-Visitor" } }];
  if (resource === "utility-bills" && query.get("scope") === "sample") where.code = { startsWith: DEMO_UTILITY_BILL_PREFIX };
  if (resource === "work-orders" && query.get("request")) where.requestId = query.get("request");
  const delegate = (prisma as any)[def.model];
  const include = def.includeForSession?.(session) ?? def.include;
  let charges: Row[] = [];
  if (serviceBill || resource === "maintenance-fees" || resource === "late-fees" ||
      (resource === "utility-bills" && query.get("scope") !== "sample")) {
    const invoices = getResource("invoices");
    assertCan(invoices, session, "read");
    charges = await invoiceListCharges(prisma, resource, { ...invoices.where, ...invoices.whereForSession?.(session) });
  }
  const orderBy = metadata || query.has("sort")
    ? [def.orderBy ?? { createdAt: "desc" }].flat().concat({ id: "asc" })
    : newestFirst(def.model);
  if (metadata && !spec.meta.length) return NextResponse.json({ rows: [], total: 0 });
  const projection = metadata && metadataProjection(resource, def.model);
  if (projection && !charges.length) {
    const data: Row[] = await delegate.findMany({ where, orderBy, select: projection.select });
    return NextResponse.json({ total: data.length, rows: projection.map ? data.map(projection.map) : data,
      canReportServices: resource === "maintenance-requests" ? canReportServices(session) : undefined });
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
  const today = appDayjs().startOf("day").toDate();
  if (!metadata && !charges.length) pushMenuFilters(resource, query, where, today);
  // Both default creation order and explicit due-date order can paginate in SQL.
  const defaultBillSort = !query.has("sort") ||
    (query.get("sort") === "dueDate" && query.get("direction") === "desc");
  if (!charges.length && serviceBill && !metadata && defaultBillSort &&
      ![...query.keys()].some(k => k.startsWith("f.") || ["q", "start", "end", "phone"].includes(k))) {
    const tab = query.get("tab");
    const pageWhere = tab ? { AND: [where, billingStatusWhere(tab, today)] } : where;
    const [records, groups, overdue, ctx] = await Promise.all([
      delegate.findMany({ ...args, where: pageWhere, skip, take }) as Promise<Row[]>,
      prisma.utilityBill.groupBy({ by: ["status"], where, _count: { _all: true } }),
      prisma.utilityBill.count({ where: { AND: [where, { status: "Unpaid", dueDate: { lt: today } }] } }),
      format(),
    ]);
    const counts: Record<string, number> = Object.create(null);
    let total = 0;
    for (const group of groups) {
      counts[group.status] = group._count._all;
      total += group._count._all;
    }
    if (overdue) {
      counts.Unpaid -= overdue;
      if (!counts.Unpaid) delete counts.Unpaid;
      counts.Overdue = (counts.Overdue ?? 0) + overdue;
    }
    counts.All = total;
    return NextResponse.json({ total: tab ? counts[tab] ?? 0 : total, counts,
      rows: records.map(record => serializeRow(def, record, ctx)) });
  }

  // PostgreSQL's default collation differs from the English/Myanmar numeric
  // collators. Sort only IDs and names, then read relations for one page.
  if (resource === "staff" && !metadata && query.get("sort") === "name" &&
      ![...query.keys()].some(k => k.startsWith("f.") || ["q", "start", "end", "phone", "tab"].includes(k))) {
    const names = await prisma.staff.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, name: true } });
    const sorted = filterMenuRows(names.map(row => ({ ...row, _raw: {} })), resource, query);
    const ids = sorted.slice(skip, skip + take).map(row => row.id);
    const records: Row[] = ids.length ? await delegate.findMany({ ...args,
      where: { AND: [where, { id: { in: ids } }] }, take }) : [];
    const byId = new Map(records.map(record => [record.id, record]));
    const ctx = await format();
    return NextResponse.json({ total: names.length, rows: ids.flatMap(id => {
      const record = byId.get(id);
      return record ? [serializeRow(def, record, ctx)] : [];
    }) });
  }

  const filtering = [...query.keys()].some(k => k.startsWith("f.") || ["q", "start", "end", "sort", "phone", "tab"].includes(k));

  // Ordinary navigation needs only one database page. Derived labels, calculated
  // statuses and formatted searches use the same serializers as detail views.
  if (!charges.length && !metadata && !filtering && !serviceBill) {
    const [records, total, ctx] = await Promise.all([
      delegate.findMany({ ...args, skip, take }), delegate.count({ where }), format(),
    ]);
    const pageRows = records.map((row: Row) => serializeRow(def, row, ctx));
    if (resource === "work-orders") await addTaskPhotoLinks(prisma, pageRows);
    return NextResponse.json({ total, rows: pageRows });
  }
  const [records, ctx] = await Promise.all([delegate.findMany(args) as Promise<Row[]>, format()]);
  // Merge before filtering, counting tabs and paging. Only projected rows link to invoices.
  const rows = records.map(row => serializeRow(def, row, ctx));
  if (charges.length) {
    for (const charge of charges) {
      const row = serializeRow(def, charge, ctx);
      row.invoiceId = charge.invoiceId;
      rows.push(row);
    }
    rows.sort((a, b) => String(b._raw.createdAt).localeCompare(String(a._raw.createdAt)) || b.id.localeCompare(a.id));
  }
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
  const pageRows = filtered.slice(skip, skip + take);
  if (resource === "work-orders") await addTaskPhotoLinks(prisma, pageRows);
  return NextResponse.json({ total: filtered.length, rows: pageRows });
});
