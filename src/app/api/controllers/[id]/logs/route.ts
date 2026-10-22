import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/server/session";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    await requireSession();

    const logs = await prisma.modbusCommandLog.findMany({
      where: { controllerId: params.id },
      include: { device: { select: { name: true } } },
      orderBy: { executedAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ logs });
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
