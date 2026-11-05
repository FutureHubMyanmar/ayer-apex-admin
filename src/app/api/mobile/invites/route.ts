import { NextResponse } from "next/server";
import { z } from "zod";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { handle } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { serializePass, VISIT_TYPES } from "@/lib/server/mobile-invites";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const passes = await prisma.visitorPass.findMany({ where: { hostUnitId: requireUnit(resident) }, orderBy: { validFrom: "desc" }, take: 200 });
  return NextResponse.json(passes.map(serializePass));
});

const body = z.object({
  visitType: z.enum(VISIT_TYPES),
  /** e.g. contractor trade: "Electrical" */
  detail: z.string().trim().max(60).optional(),
  name: z.string().trim().min(1, "Enter the visitor's name").max(100),
  phone: z.string().trim().max(30).optional(),
  vehicleNo: z.string().trim().max(30).optional(),
  notes: z.string().trim().max(300).optional(),
  date: z.coerce.date(),
});

export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const hostUnitId = requireUnit(resident);
  const input = body.parse(await req.json());
  const purpose = `${input.visitType}${input.detail ? ` (${input.detail})` : ""}${input.notes ? `: ${input.notes}` : ""}`;
  const day = dayjs(input.date).startOf("day");

  const pass = await prisma.$transaction(async (tx) =>
    tx.visitorPass.create({
      data: {
        code: await nextCode(tx, "VP"),
        visitorName: input.name,
        phone: input.phone || null,
        vehicleNo: input.vehicleNo || null,
        purpose,
        hostUnitId,
        validFrom: day.toDate(),
        validTo: day.endOf("day").toDate(),
        type: "Single Entry",
        status: "Active",
      },
    })
  );
  return NextResponse.json(serializePass(pass), { status: 201 });
});
