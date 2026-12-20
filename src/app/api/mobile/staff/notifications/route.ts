import { isParkingStaff } from "@/lib/server/parking-arrival";
import { isVipStaff } from "@/lib/server/vip-visit";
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
    where: { OR: [
      { vipId: null, parkingId: null, AND: [where] },
      ...(isVipStaff(staff) ? [{ vipId: { not: null }, staffId: staff.id }] : []),
      ...(isParkingStaff(staff) ? [{ parkingId: { not: null }, staffId: staff.id }] : []),
    ] },
    include: {
      parking: { select: { code: true, task: { select: { status: true } } } },
      vip: { select: { code: true, status: true } }, request: { select: { code: true, status: true } } },
    orderBy: { createdAt: "desc" },
    take: manager || security ? 150 : 50,
  });

  // Admin/VIP/Delivery alerts are fanned out to multiple users/staff at the same time.
  // Deduplicate identical alerts within a 60-second sliding window (avoiding fixed-bucket boundary splits),
  // preferring the signed-in staff member's own row when multiple copies exist.
  const deduped: typeof rows = [];
  const lastSeenByKey = new Map<string, { index: number; time: number }>();
  for (const row of rows) {
    const key = `${row.type}|${row.parkingId ?? row.vipId ?? row.requestId ?? ""}|${row.title.trim().toLowerCase()}|${row.message.trim().toLowerCase()}`;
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
    requestCode: row.parking?.code ?? row.vip?.code ?? row.request?.code ?? null,
    requestId: row.parkingId ?? row.vipId ?? row.requestId,
    requestStatus: row.parking?.task?.status ?? row.vip?.status ?? row.request?.status ?? null,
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
      select: { id: true, vipId: true, parkingId: true, type: true, requestId: true, title: true, message: true, createdAt: true },
    });
    if (target?.vipId || target?.parkingId) {
      await prisma.notification.updateMany({ where: { id: target.id, staffId: staff.id, readAt: null }, data: { readAt: now } });
    } else if (target) {
      await prisma.notification.updateMany({
        where: {
          readAt: null, vipId: null, parkingId: null,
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

  const nonVip = manager
      ? { readAt: null }
      : security
        ? {
            readAt: null,
            OR: [
              { staffId: staff.id },
              { title: { contains: "VIP", mode: "insensitive" as const } },
              { title: { contains: "Visitor", mode: "insensitive" as const } },
              { title: { contains: "Delivery", mode: "insensitive" as const } },
              { title: { contains: "Approval", mode: "insensitive" as const } },
            ],
          }
        : (body.id ? { id: body.id, staffId: staff.id } : { staffId: staff.id, readAt: null });
  await prisma.notification.updateMany({
    where: { OR: [
      { staffId: staff.id, OR: [{ vipId: { not: null } }, { parkingId: { not: null } }], readAt: null, ...(body.id ? { id: body.id } : {}) },
      { vipId: null, parkingId: null, AND: [nonVip] },
    ] },
    data: { readAt: now },
  });
  return NextResponse.json({ ok: true });
});
