import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { HttpError, MANAGER_ROLES, requireSession } from "@/lib/server/session";
import { canReadServices } from "@/lib/service-permissions";
import { appISOString } from "@/lib/date-time";

export const dynamic = "force-dynamic";

async function notificationScope(): Promise<Prisma.NotificationWhereInput> {
  const session = await requireSession();
  const userId = session.user.id;
  const management = MANAGER_ROLES.includes(session.user.role ?? "");
  if (canReadServices(session)) return management ? { userId } : { userId, type: { not: "VISITOR_REQUEST_SUBMITTED" } };
  if (management) return { userId, type: "VISITOR_REQUEST_SUBMITTED" };
  throw new HttpError(403, "Service permission required");
}

export async function GET() {
  try {
    const where = await notificationScope();
    const rows = await prisma.notification.findMany({
      where,
      include: { request: { select: { code: true, status: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json(rows.map(row => ({
      ...row,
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
