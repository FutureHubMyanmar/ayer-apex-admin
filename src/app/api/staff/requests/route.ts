import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFormatCtx, getResource, serializeRow } from "@/lib/server/crud";
import { HttpError } from "@/lib/server/session";

export const dynamic = "force-dynamic";

async function staffContext() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) throw new HttpError(401, "Unauthorized");
  if (session.user.role !== "Staff") throw new HttpError(403, "Staff access required");
  const staff = await prisma.staff.findUnique({ where: { userId: session.user.id } });
  if (!staff) throw new HttpError(403, "Your account is not linked to a Staff profile");
  return staff;
}

export async function GET() {
  try {
    const staff = await staffContext();
    const def = getResource("maintenance-requests");
    const rows = await prisma.maintenanceRequest.findMany({
      where: { staffId: staff.id },
      include: def.include,
      orderBy: { date: "desc" },
      take: 200,
    });
    const ctx = await getFormatCtx();
    return NextResponse.json(rows.map((row) => serializeRow(def, row, ctx)));
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const staff = await staffContext();
    const body = await req.json();
    if (!body.id || !["In Progress", "Completed"].includes(body.status)) {
      throw new HttpError(400, "A request id and a valid status are required");
    }
    const request = await prisma.maintenanceRequest.findFirst({ where: { id: body.id, staffId: staff.id } });
    if (!request) throw new HttpError(404, "Assigned request not found");
    const updated = await prisma.maintenanceRequest.update({ where: { id: request.id }, data: { status: body.status } });
    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
