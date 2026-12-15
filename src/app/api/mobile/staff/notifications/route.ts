import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireStaff } from "@/lib/server/mobile-auth";
import { appISOString } from "@/lib/date-time";
import { initFirebaseAdmin } from "@/lib/server/push-notification";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const rows = await prisma.notification.findMany({
    where: { staffId: staff.id },
    include: { request: { select: { code: true, status: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  // Only ask a running app to alert when the server cannot send via FCM.
  const localVipAlerts = rows.some((row) => row.type === "VIP_REQUEST_ASSIGNED" && !row.readAt)
    && !initFirebaseAdmin({ quiet: true });
  const notifications = rows.map((row) => ({
    id: row.id,
    code: row.code,
    title: row.title,
    message: row.message,
    type: row.type,
    localAlert: localVipAlerts && row.type === "VIP_REQUEST_ASSIGNED" && !row.readAt,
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
  const body = await req.json().catch(() => ({}));
  await prisma.notification.updateMany({
    where: body.id ? { id: body.id, staffId: staff.id } : { staffId: staff.id, readAt: null },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ ok: true });
});
