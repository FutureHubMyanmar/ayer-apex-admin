import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { handle } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { mobileInviteCreateSchema, mobileInvitePurpose, serializePass } from "@/lib/server/mobile-invites";
import { visitorDoorCreate } from "@/lib/server/hikcentral/visitor-door";
import { visitorDoorQrSelection } from "@/lib/visitor-door-qr";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const passes = await prisma.visitorPass.findMany({
    where: { hostUnitId: requireUnit(resident) }, orderBy: { validFrom: "desc" }, take: 200,
    include: { doorCredential: visitorDoorQrSelection },
  });
  return NextResponse.json(passes.map(serializePass));
});

export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const hostUnitId = requireUnit(resident);
  const input = mobileInviteCreateSchema.parse(await req.json());
  const purpose = mobileInvitePurpose(input);
  const validity = { hostUnitId, validFrom: input.validFrom, validTo: input.validTo, status: "Active" };

  const pass = await prisma.$transaction(async (tx) =>
    tx.visitorPass.create({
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
      include: { doorCredential: visitorDoorQrSelection },
    })
  );
  return NextResponse.json(serializePass(pass), { status: 201 });
});
