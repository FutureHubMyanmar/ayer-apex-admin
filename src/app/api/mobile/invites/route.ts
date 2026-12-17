import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { handle, HttpError, MANAGER_ROLES } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { mobileInviteCreateSchema, mobileInviteInclude, mobileInvitePurpose, serializePass, visitorRequestSubmittedMessage } from "@/lib/server/mobile-invites";
import { visitorDoorCreate } from "@/lib/server/hikcentral/visitor-door";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const passes = await prisma.visitorPass.findMany({
    where: { hostUnitId: requireUnit(resident) }, orderBy: { validFrom: "desc" }, take: 200,
    include: mobileInviteInclude,
  });
  return NextResponse.json(passes.map(serializePass));
});

export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const hostUnitId = requireUnit(resident);
  const input = mobileInviteCreateSchema.parse(await req.json());
  const purpose = mobileInvitePurpose(input);
  const isGuest = input.visitType === "Guest";
  if (isGuest && input.validTo <= new Date()) throw new HttpError(400, "The invitation must end in the future");
  const validity = { hostUnitId, validFrom: input.validFrom, validTo: input.validTo, status: "Active" };

  const pass = await prisma.$transaction(async (tx) => {
    const created = await tx.visitorPass.create({
      data: {
        code: await nextCode(tx, "VP"),
        visitorName: input.name,
        invitedByResidentId: resident.id,
        phone: input.phone || null,
        vehicleNo: input.vehicleNo || null,
        purpose,
        ...validity,
        type: "Single Entry",
        doorCredential: visitorDoorCreate(validity),
      },
      include: mobileInviteInclude,
    });
    if (isGuest) {
      const management = await tx.user.findMany({
        where: { status: "Active", role: { is: { status: "Active", name: { in: MANAGER_ROLES } } } },
        select: { id: true },
      });
      const copy = visitorRequestSubmittedMessage(resident.unit?.unitNumber, input.validFrom, input.validTo);
      for (const user of management) {
        await tx.notification.create({ data: {
          code: await nextCode(tx, "NOT"), userId: user.id, type: "VISITOR_REQUEST_SUBMITTED", ...copy,
        } });
      }
    }
    return created;
  });
  return NextResponse.json(serializePass(pass), { status: 201 });
});
