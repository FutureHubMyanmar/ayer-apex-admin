import type { Session } from "next-auth";
import { Prisma } from "@prisma/client";
import { vipPhoto } from "./vip-photo";
import { prisma } from "@/lib/prisma";
import { appDayjs, formatAppTime } from "@/lib/date-time";
import { validCalendarDate } from "@/lib/admin-ui/visitor-pass-create";
import { canManageServices, serviceRequestScope, taskAssignedToUser } from "@/lib/service-permissions";
import { HttpError } from "./session";
import { visitorNameFromImage } from "./vip-recognition";

// Temporarily hide parking tasks in the web VIP list only.
const hideParking = true;

const orderBy: Prisma.MaintenanceRequestOrderByWithRelationInput[] = [
  { vipVisitor: { registeredAt: "desc" } }, { createdAt: "desc" }, { id: "desc" },
];

const sortFields = new Map([
  ["code", Prisma.sql`substring(code from '[0-9]+$')::numeric`],
  ["visitorName", Prisma.sql`lower(visitor)`],
  ["destination", Prisma.sql`lower(trim(destination))`],
  ["description", Prisma.sql`lower(description)`],
  ["status", Prisma.sql`lower(status)`],
  ["requestDateTime", Prisma.sql`registered_at`],
]);

function projection(session: Session) {
  return {
    id: true, code: true, status: true, description: true,
    vipVisitor: { select: { registeredAt: true, host: true } },
    vipIdentity: { select: { displayName: true } },
    visitorImage: { select: { fileName: true, path: true } },
    workOrders: {
      where: canManageServices(session) ? {} : taskAssignedToUser(session.user.id),
      orderBy: { createdAt: "asc" as const },
      select: { location: true },
    },
  };
}

type ListEntry = Prisma.MaintenanceRequestGetPayload<{ select: ReturnType<typeof projection> }>;

function display(row: ListEntry) {
  return {
    id: row.id, code: row.code, status: row.status, description: row.description,
    visitorName: visitorNameFromImage(row.visitorImage?.fileName, row.vipIdentity?.displayName),
    destination: row.workOrders.at(-1)?.location.trim() || null,
    requestDateTime: formatAppTime(row.vipVisitor!.registeredAt, "YYYY-MM-DD HH:mm:ss"),
    hasImage: !!row.visitorImage?.path && !row.visitorImage.path.startsWith("demo://"),
  };
}

// Match the displayed camera prefix, latest visible destination and assigned staff.
// Group staff in PostgreSQL so search and export never load every task into Node.
async function searchPage(session: Session, q: string, start: string | null, end: string | null, requested: number, size: number, ordering: Prisma.Sql) {
  const manager = canManageServices(session);
  const scope = manager ? Prisma.empty : Prisma.sql`WHERE EXISTS (
    SELECT 1 FROM "Staff" s WHERE s."userId" = ${session.user.id} AND s.status = 'Active'
    AND (s.id = w."staffId" OR EXISTS (
      SELECT 1 FROM "WorkOrderAssignee" a WHERE a."workOrderId" = w.id AND a."staffId" = s.id
    ))
  )`;
  const [page] = await prisma.$queryRaw<{ total: number; ids: string[] }[]>`
    WITH candidates AS (
      SELECT r.id, r.code, r.description, r.status, r."createdAt", v.registered_at,
        coalesce(v.host, '-') AS host,
        coalesce(nullif(trim(CASE WHEN strpos(i."fileName", '_') > 1 THEN split_part(i."fileName", '_', 1) END), ''),
          trim(identity."displayName")) AS visitor
      FROM "MaintenanceRequest" r JOIN vip_visitor v ON v.request_id = r.id
      LEFT JOIN "VisitorImageImport" i ON i."requestId" = r.id
      LEFT JOIN "VipIdentity" identity ON identity.id = r."vipIdentityId"
      WHERE r.category = 'VIP-Visitor'
        ${hideParking ? Prisma.sql`AND NOT EXISTS (
          SELECT 1 FROM "WorkOrder" p WHERE p."requestId" = r.id AND p.location = 'Parking'
        )` : Prisma.empty}
        ${start ? Prisma.sql`AND v.registered_at >= ${appDayjs(start).toDate()} AT TIME ZONE 'UTC'` : Prisma.empty}
        ${end ? Prisma.sql`AND v.registered_at < ${appDayjs(end).add(1,"day").toDate()} AT TIME ZONE 'UTC'` : Prisma.empty}
    ), tasks AS (
      SELECT w."requestId", w.location, w."createdAt",
        coalesce(nullif(concat_ws(' / ', owner.name,
          string_agg(s.name, ' / ' ORDER BY a."staffId"), t.name), ''), w.department) AS assigned
      FROM "WorkOrder" w JOIN candidates c ON c.id = w."requestId"
      LEFT JOIN "Staff" owner ON owner.id = w."staffId"
      LEFT JOIN "WorkOrderAssignee" a ON a."workOrderId" = w.id AND a."staffId" IS DISTINCT FROM w."staffId"
      LEFT JOIN "Staff" s ON s.id = a."staffId"
      LEFT JOIN "Technician" t ON t.id = w."technicianId"
      ${scope}
      GROUP BY w.id, owner.name, t.name
    ), details AS (
      SELECT "requestId", (array_agg(location ORDER BY "createdAt" DESC))[1] AS destination,
        string_agg(assigned, ', ' ORDER BY "createdAt") FILTER (WHERE assigned <> 'Unassigned') AS staff
      FROM tasks GROUP BY "requestId"
    ), matches AS (
      SELECT c.*, d.destination FROM candidates c
      ${manager ? Prisma.sql`LEFT JOIN` : Prisma.sql`JOIN`} details d ON d."requestId" = c.id
      WHERE EXISTS (SELECT 1 FROM unnest(ARRAY[c.code, c.visitor, c.host, d.destination,
        coalesce(d.staff, 'Unassigned'), c.status, c.description]) field WHERE strpos(lower(field), ${q}) > 0)
    ), counts AS (SELECT count(*)::int AS total FROM matches)
    SELECT total, ARRAY(SELECT id FROM matches ORDER BY ${ordering}, registered_at DESC, "createdAt" DESC, id DESC
      LIMIT ${size} OFFSET (LEAST(${Math.min(requested - 1, 2147483647)}::bigint,
        greatest(total - 1, 0) / ${size}::int) * ${size})) AS ids FROM counts`;
  return page;
}

export function vipRequestWhere(session: Session): Prisma.MaintenanceRequestWhereInput {
  return {
    ...serviceRequestScope(session), category: "VIP-Visitor",
    NOT: hideParking ? { workOrders: { some: { location: "Parking" } } } : undefined,
    vipVisitor: { isNot: null },
  };
}

export async function activeVipVisitors(session: Session) {
  const where = vipRequestWhere(session);
  const [total, rows] = await Promise.all([
    prisma.maintenanceRequest.count({ where }),
    prisma.maintenanceRequest.findMany({
      where: { ...where, status: { in: ["Pending", "In Progress"] } },
      orderBy, select: projection(session),
    }),
  ]);
  return { total, rows: rows.map(display) };
}

export async function vipPage(session: Session, params: URLSearchParams) {
  const requested = Number(params.get("page") ?? 1);
  const size = Number(params.get("size") ?? 5);
  const q = params.get("q")?.trim().toLowerCase() ?? "";
  const start = params.get("start"), end = params.get("end");
  if (!Number.isSafeInteger(requested) || requested < 1 || !Number.isInteger(size) || size < 1 || size > 100 ||
      (start && !validCalendarDate(start)) || (end && !validCalendarDate(end))) {
    throw new HttpError(400, "Invalid page or date");
  }
  const where: Prisma.MaintenanceRequestWhereInput = {
    ...vipRequestWhere(session),
    vipVisitor: { is: { registeredAt: {
      gte: start ? appDayjs(start).toDate() : undefined,
      lt: end ? appDayjs(end).add(1, "day").toDate() : undefined,
    } } },
  };
  const key = params.get("sort") ?? "requestDateTime";
  const field = sortFields.get(key);
  const direction = params.get("direction") ?? "desc";
  if (!field || !["asc", "desc"].includes(direction)) throw new HttpError(400, "Invalid VIP sort");
  const ordering = Prisma.sql`${field} ${direction === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`} NULLS LAST`;
  const search = q || key !== "requestDateTime" || direction === "asc"
    ? await searchPage(session, q, start, end, requested, size, ordering) : null;
  if (search) where.AND = { id: { in: search.ids } };
  const total = search?.total ?? await prisma.maintenanceRequest.count({ where });
  const page = Math.min(requested, Math.max(1, Math.ceil(total / size)));
  const rows = total ? await prisma.maintenanceRequest.findMany({
    where, orderBy, select: projection(session), skip: search ? 0 : (page - 1) * size, take: size,
  }) : [];
  if (search) {
    // Prisma's IN filter does not preserve the sorted page order.
    const ranks = new Map(search.ids.map((id, index) => [id, index]));
    rows.sort((a, b) => ranks.get(a.id)! - ranks.get(b.id)!);
  }
  return { total, page, rows: rows.map(display) };
}

// Authorize the whole visible page in one query. Never return file paths to the browser.
export async function vipImages(session: Session, ids: string[]) {
  if (!ids.length || ids.length > 5) throw new HttpError(400, "Invalid image count");
  const images = await prisma.visitorImageImport.findMany({
    where: { requestId: { in: ids }, request: { is: { ...serviceRequestScope(session), category: "VIP-Visitor" } } },
    select: { requestId: true, path: true, imageBase64: true },
  });
  const result: Record<string, string> = {};
  await Promise.all(images.map(async image => {
    if (!/\.(png|jpe?g)$/i.test(image.path) || image.path.startsWith("demo://")) return;
    const photo = await vipPhoto(image);
    if (!photo) return;
    const type = /\.png$/i.test(image.path) ? "png" : "jpeg";
    result[image.requestId] = Buffer.byteLength(photo, "base64") > 512 * 1024
      ? "/api/vip-requests/" + encodeURIComponent(image.requestId) + "/image"
      : "data:image/" + type + ";base64," + photo;
  }));
  return result;
}
