import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { HttpError, requireSession } from "@/lib/server/session";
import { appISOString } from "@/lib/date-time";
import { dashboardNotificationScope } from "@/lib/visitor-invite-notifications";

export const dynamic = "force-dynamic";

async function notificationScope() {
  const scope = dashboardNotificationScope(await requireSession());
  if (!scope) throw new HttpError(403, "Service or Visitors permission required");
  return scope;
}

export async function GET() {
  try {
    const where = await notificationScope();
    const rows = await prisma.notification.findMany({
      where,
      include: { parking: { select: { task: { select: { parkingBill: { select: { id: true } } } } } }, vip: { select: { code: true, status: true } }, request: { select: { code: true, status: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 80,
    });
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
    return NextResponse.json(deduped.map(row => ({
      ...row, parkingBillId: row.parking?.task?.parkingBill?.id, requestId: row.vipId ?? row.requestId, request: row.vip ?? row.request,
      recentArrival: (row.type === "VIP_ARRIVAL" || row.type === "VIP_REQUEST_ASSIGNED") && now - row.createdAt.getTime() <= 30_000,
      createdAt: appISOString(row.createdAt),
      readAt: row.readAt ? appISOString(row.readAt) : null,
    })));
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const scope = await notificationScope();
    const body = await req.json().catch(() => ({}));
    const where = body.id ? { ...scope, id: body.id } : { ...scope, readAt: null };
    await prisma.notification.updateMany({ where, data: { readAt: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
