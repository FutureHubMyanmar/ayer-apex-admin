import { NextResponse } from "next/server";
import type { VisitorPass } from "@prisma/client";
import { visitorValidityTime } from "@/lib/admin-ui/visitor-pass-create";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { guardVisitorDoorChange } from "@/lib/server/hikcentral/visitor-door";
import { mobileInviteEditSchema, mobileInvitePurpose, serializePass } from "@/lib/server/mobile-invites";
import { visitorDoorQrSelection } from "@/lib/visitor-door-qr";

export const dynamic = "force-dynamic";

export const PATCH = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const resident = await requireResident(req);
  const hostUnitId = requireUnit(resident);
  const input = mobileInviteEditSchema.parse(await req.json());
  const updated = await prisma.$transaction(async (tx) => {
    const [owned] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "VisitorPass"
      WHERE id = ${params.id} AND "hostUnitId" = ${hostUnitId} AND "invitedByResidentId" = ${resident.id} FOR UPDATE`;
    if (!owned) throw new HttpError(404, "Invite not found");
    const current = await tx.visitorPass.findUniqueOrThrow({ where: { id: owned.id } });
    if (current.status !== "Active" || current.validTo <= new Date()) throw new HttpError(409, "Only active invites can be edited");

    const changes: Partial<Pick<VisitorPass, "visitorName" | "phone" | "vehicleNo" | "purpose" | "validFrom" | "validTo">> = {
      ...(input.name !== undefined ? { visitorName: input.name } : {}),
      ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
      ...(input.vehicleNo !== undefined ? { vehicleNo: input.vehicleNo || null } : {}),
      ...(input.validFrom !== undefined ? { validFrom: visitorValidityTime(input.validFrom).toDate() } : {}),
      ...(input.validTo !== undefined ? { validTo: visitorValidityTime(input.validTo, true).toDate() } : {}),
    };
    if (input.visitType !== undefined || input.detail !== undefined || input.notes !== undefined) {
      const fields = serializePass(current);
      changes.purpose = mobileInvitePurpose({
        visitType: input.visitType ?? fields.visitType, detail: input.detail ?? fields.detail, notes: input.notes ?? fields.notes,
      });
    }
    await guardVisitorDoorChange(tx, current.id, changes);
    return tx.visitorPass.update({ where: { id: current.id }, data: changes, include: { doorCredential: visitorDoorQrSelection } });
  });
  return NextResponse.json(serializePass(updated));
});

/** Cancels one of the resident's own invites (the pass is revoked, not deleted). */
export const DELETE = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const resident = await requireResident(req);
  const hostUnitId = requireUnit(resident);
  const updated = await prisma.$transaction(async (tx) => {
    const where = { id: params.id, hostUnitId };
    if (!(await tx.visitorPass.updateMany({ where, data: { status: "Revoked" } })).count) {
      throw new HttpError(404, "Invite not found");
    }
    return tx.visitorPass.findFirstOrThrow({ where, include: { doorCredential: visitorDoorQrSelection } });
  });
  return NextResponse.json(serializePass(updated));
});
