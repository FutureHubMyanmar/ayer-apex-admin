import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { HttpError, requireSession } from "@/lib/server/session";
import { appISOString } from "@/lib/date-time";
import { dashboardNotificationScope } from "@/lib/visitor-invite-notifications";
import { SERVICE_NOTIFICATION_TYPES } from "@/lib/dashboard-notification-types";

export const dynamic = "force-dynamic";

async function notificationScope() {
  const scope = dashboardNotificationScope(await requireSession());
  if (!scope) throw new HttpError(403, "Service or Visitors permission required");
  return scope;
}

export async function GET(req: Request) {
  try {
    const scope = await notificationScope();
    const bell = new URL(req.url).searchParams.get("bell") === "1";
    const where = bell ? { AND: [scope, { type: { in: SERVICE_NOTIFICATION_TYPES } }] } : scope;
    const [rows, unreadCount] = await Promise.all([prisma.notification.findMany({
      where,
      include: {
        parking: { select: { task: { select: { parkingBill: { select: { id: true } } } } } },
        vip: !bell && { select: { code: true, status: true } },
        request: !bell && { select: { code: true, status: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 80,
    }), bell ? prisma.notification.count({ where: { ...where, readAt: null } }) : 0]);
    const deduped: typeof rows = [];
    const seenAt = new Map<string, number>();
    for (const row of rows) {
      const key = `${row.type}|${row.parkingId ?? row.vipId ?? row.requestId ?? ""}|${row.title.trim().toLowerCase()}|${row.message.trim().toLowerCase()}`;
      const time = row.createdAt.getTime();
      const prev = seenAt.get(key);
      if (prev !== undefined && Math.abs(prev - time) <= 60_000) continue;
      seenAt.set(key, time);
      deduped.push(row);
      if (deduped.length >= 50) break;
    }
    const now = Date.now();
    const updates = deduped.map(row => ({
      ...row, parkingBillId: row.parking?.task?.parkingBill?.id, requestId: row.vipId ?? row.requestId, request: row.vip ?? row.request,
      recentArrival: (row.type === "VIP_ARRIVAL" || row.type === "VIP_REQUEST_ASSIGNED") && now - row.createdAt.getTime() <= 30_000,
      createdAt: appISOString(row.createdAt),
      readAt: row.readAt ? appISOString(row.readAt) : null,
    }));
    return NextResponse.json(bell ? { updates, unreadCount } : updates);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const scope = await notificationScope();
    const body = await req.json().catch(() => null);
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id && body?.all !== true) throw new HttpError(400, "Specify a notification id or all: true");
    const where = id
      ? { ...scope, id, readAt: null }
      : { AND: [scope, { type: { in: SERVICE_NOTIFICATION_TYPES } }], readAt: null };
    await prisma.notification.updateMany({ where, data: { readAt: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
