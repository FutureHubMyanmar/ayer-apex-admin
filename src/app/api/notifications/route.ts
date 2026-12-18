import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { HttpError, requireSession } from "@/lib/server/session";
import { canReadServices } from "@/lib/service-permissions";
import { appISOString } from "@/lib/date-time";

export const dynamic = "force-dynamic";

async function sessionUser() {
  const session = await requireSession();
  if (!canReadServices(session)) throw new HttpError(403, "Service permission required");
  return session.user.id;
}

export async function GET() {
  try {
    const userId = await sessionUser();
    const rows = await prisma.notification.findMany({
      where: { userId },
      include: { request: { select: { code: true, status: true } } },
      orderBy: { createdAt: "desc" },
      take: 80,
    });
    const deduped: typeof rows = [];
    const seenAt = new Map<string, number>();
    for (const row of rows) {
      const key = `${row.type}|${row.requestId ?? ""}|${row.title.trim().toLowerCase()}|${row.message.trim().toLowerCase()}`;
      const time = row.createdAt.getTime();
      const prev = seenAt.get(key);
      if (prev !== undefined && Math.abs(prev - time) <= 60_000) continue;
      seenAt.set(key, time);
      deduped.push(row);
      if (deduped.length >= 50) break;
    }
    return NextResponse.json(deduped.map(row => ({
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
    const userId = await sessionUser();
    const body = await req.json().catch(() => ({}));
    const where = body.id ? { id: body.id, userId } : { userId, readAt: null };
    await prisma.notification.updateMany({ where, data: { readAt: new Date() } });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
