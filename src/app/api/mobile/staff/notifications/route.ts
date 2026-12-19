import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { isManagerStaff, isSecurityStaff, requireStaff } from "@/lib/server/mobile-auth";
import { appISOString } from "@/lib/date-time";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const manager = isManagerStaff(staff);
  const security = isSecurityStaff(staff);
  const where = manager
    ? {
        OR: [
          { type: { not: "PASSWORD_CHANGED" } },
          { staffId: staff.id },
        ],
      }
    : security
      ? {
          AND: [
            {
              OR: [
                { type: { not: "PASSWORD_CHANGED" } },
                { staffId: staff.id },
              ],
            },
            {
              OR: [
                { staffId: staff.id },
                { request: { is: { category: "VIP-Visitor" } } },
                { title: { contains: "VIP", mode: "insensitive" as const } },
                { title: { contains: "Visitor", mode: "insensitive" as const } },
                { title: { contains: "Delivery", mode: "insensitive" as const } },
                { title: { contains: "Approval", mode: "insensitive" as const } },
              ],
            },
          ],
        }
      : { staffId: staff.id };
  const rows = await prisma.notification.findMany({
    where,
    include: { request: { select: { code: true, status: true } } },
    orderBy: { createdAt: "desc" },
    take: manager || security ? 150 : 50,
  });

  // Admin/VIP/Delivery alerts are fanned out to multiple users/staff at the same time.
  // Deduplicate identical alerts within a 60-second sliding window (avoiding fixed-bucket boundary splits),
  // preferring the signed-in staff member's own row when multiple copies exist.
  const deduped: typeof rows = [];
  const lastSeenByKey = new Map<string, { index: number; time: number }>();
  for (const row of rows) {
    const key = `${row.type}|${row.requestId ?? ""}|${row.title.trim().toLowerCase()}|${row.message.trim().toLowerCase()}`;
    const time = row.createdAt.getTime();
    const prev = lastSeenByKey.get(key);
    if (prev && Math.abs(prev.time - time) <= 60_000) {
      // If the kept row wasn't owned by this staff member but this copy is, prefer the staff member's own row.
      if (deduped[prev.index].staffId !== staff.id && row.staffId === staff.id) {
        deduped[prev.index] = row;
      }
      continue;
    }
    lastSeenByKey.set(key, { index: deduped.length, time });
    deduped.push(row);
    if (deduped.length >= (manager || security ? 100 : 50)) break;
  }

  const notifications = deduped.map((row) => ({
    id: row.id,
    code: row.code,
    title: row.title,
    message: row.message,
    type: row.type,
    readAt: row.readAt ? appISOString(row.readAt) : null,
    createdAt: appISOString(row.createdAt),
    requestCode: row.request?.code ?? null,
    requestId: row.requestId,
    requestStatus: row.request?.status ?? null,
  }));
  return NextResponse.json({
    notifications,
    latest: notifications[0] ?? null,
    unreadCount: notifications.filter((row) => !row.readAt).length,
    message: notifications.length ? null : "No notifications yet",
  });
});

export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const manager = isManagerStaff(staff);
  const security = isSecurityStaff(staff);
  const body = await req.json().catch(() => ({}));
  const now = new Date();

  if (body.id && (manager || security)) {
    const target = await prisma.notification.findUnique({
      where: { id: body.id },
      select: { id: true, type: true, requestId: true, title: true, message: true, createdAt: true },
    });
    if (target) {
      await prisma.notification.updateMany({
        where: {
          readAt: null,
          OR: [
            { id: target.id },
            {
              type: target.type,
              requestId: target.requestId,
              title: target.title,
              message: target.message,
              createdAt: {
                gte: new Date(target.createdAt.getTime() - 60_000),
                lte: new Date(target.createdAt.getTime() + 60_000),
              },
            },
          ],
        },
        data: { readAt: now },
      });
    }
    return NextResponse.json({ ok: true });
  }

  await prisma.notification.updateMany({
    where: manager
      ? { readAt: null }
      : security
        ? {
            readAt: null,
            OR: [
              { staffId: staff.id },
              { request: { is: { category: "VIP-Visitor" } } },
              { title: { contains: "VIP", mode: "insensitive" as const } },
              { title: { contains: "Visitor", mode: "insensitive" as const } },
              { title: { contains: "Delivery", mode: "insensitive" as const } },
              { title: { contains: "Approval", mode: "insensitive" as const } },
            ],
          }
        : (body.id ? { id: body.id, staffId: staff.id } : { staffId: staff.id, readAt: null }),
    data: { readAt: now },
  });
  return NextResponse.json({ ok: true });
});
