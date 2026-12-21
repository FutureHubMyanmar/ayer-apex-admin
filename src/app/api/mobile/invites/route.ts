import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { handle } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { mobileInviteCreateSchema, mobileInvitePurpose, notifyMobileInviteCreated, serializePass } from "@/lib/server/mobile-invites";
import { visitorDoorCreate, wakeVisitorDoors } from "@/lib/server/hikcentral/visitor-door";
import { visitorDoorQrSelection } from "@/lib/visitor-door-qr";
import { queueVisitorEmails } from "@/lib/server/visitor-email";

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
  const start = performance.now();
  const resident = await requireResident(req);
  const authorized = performance.now();
  const hostUnitId = requireUnit(resident);
  const input = mobileInviteCreateSchema.parse(await req.json());
  const purpose = mobileInvitePurpose(input);
  const validity = { hostUnitId, validFrom: input.validFrom, validTo: input.validTo, status: "Active" };

  const parsed = performance.now();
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
      include: { doorCredential: visitorDoorQrSelection },
    });
    await notifyMobileInviteCreated(tx, created.code);
    await queueVisitorEmails(tx, created.id);
    return created;
  });
  const saved = performance.now();
  if (pass.doorCredential && await wakeVisitorDoors(pass.id, 1200)) {
    pass.doorCredential.status = "Ready";
  }
  const timing = ["auth;dur=" + (authorized - start).toFixed(1), "input;dur=" + (parsed - authorized).toFixed(1), "save;dur=" + (saved - parsed).toFixed(1)];
  timing.push("qr;dur=" + (performance.now() - saved).toFixed(1));
  return NextResponse.json(serializePass(pass), { status: 201, headers: { "Server-Timing": timing.join(", ") } });
});
