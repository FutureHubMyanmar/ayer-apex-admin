import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { serializePass } from "@/lib/server/mobile-invites";

export const dynamic = "force-dynamic";

/** Cancels one of the resident's own invites (the pass is revoked, not deleted). */
export const DELETE = handle(async (req: Request, { params }: { params: { id: string } }) => {
  const resident = await requireResident(req);
  const pass = await prisma.visitorPass.findFirst({ where: { id: params.id, hostUnitId: requireUnit(resident) } });
  if (!pass) throw new HttpError(404, "Invite not found");
  const updated = await prisma.visitorPass.update({ where: { id: pass.id }, data: { status: "Revoked" } });
  return NextResponse.json(serializePass(updated));
});
