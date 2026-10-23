import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { requireStaff } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const rows = await prisma.notification.findMany({
    where: { staffId: staff.id },
    include: { request: { select: { code: true, status: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json(rows);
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
