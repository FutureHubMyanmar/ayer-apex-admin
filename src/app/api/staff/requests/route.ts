import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFormatCtx, getResource, serializeRow } from "@/lib/server/crud";
import { taskAssignedTo, updateStaffTask } from "@/lib/server/service-workflow";
import { canReadServices, canManageServices } from "@/lib/service-permissions";
import { requireSession, HttpError } from "@/lib/server/session";

export const dynamic = "force-dynamic";

async function staffContext(edit = false) {
  const session = await requireSession();
  if (edit) assertPageAction(session, "work-orders", "edit");
  if (!canReadServices(session) || canManageServices(session)) throw new HttpError(403, "Assigned staff access required");
  const staff = await prisma.staff.findUnique({ where: { userId: session.user.id } });
  if (!staff || staff.status !== "Active") throw new HttpError(403, "Your account is not linked to a Staff profile");
  return staff;
}

export async function GET() {
  try {
    const staff = await staffContext();
    const def = getResource("work-orders");
    const rows = await prisma.workOrder.findMany({
      where: taskAssignedTo(staff.id),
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
    const staff = await staffContext(true);
    const body = await req.json();
    if (!body.id || !["In Progress", "Completed"].includes(body.status)) {
      throw new HttpError(400, "A request id and a valid status are required");
    }
    const updated = await prisma.$transaction(tx => updateStaffTask(tx, staff.id, body.id, body.status));
    return NextResponse.json(updated);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message ?? "Internal server error" }, { status: error?.status ?? 500 });
  }
}
