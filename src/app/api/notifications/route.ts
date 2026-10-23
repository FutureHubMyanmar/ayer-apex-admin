import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HttpError } from "@/lib/server/session";

export const dynamic = "force-dynamic";

async function sessionUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new HttpError(401, "Unauthorized");
  return session.user.id;
}

export async function GET() {
  try {
    const userId = await sessionUser();
    const rows = await prisma.notification.findMany({
      where: { userId },
      include: { request: { select: { code: true, status: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return NextResponse.json(rows);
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
