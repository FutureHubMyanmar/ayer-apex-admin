import { NextResponse } from "next/server";
import { z } from "zod";
import dayjs from "dayjs";
import { prisma } from "@/lib/prisma";
import { d, dt } from "@/lib/server/format";
import { handle, HttpError } from "@/lib/server/session";
import { requireStaff } from "@/lib/server/mobile-auth";
import { nextCode } from "@/lib/server/codes";
import { appISOString } from "@/lib/date-time";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  await requireStaff(req);
  const url = new URL(req.url);
  const search = url.searchParams.get("search")?.trim().toLowerCase();
  const lookup = url.searchParams.get("lookup")?.trim();
  const statusParam = url.searchParams.get("status");

  // Direct lookup for QR code / pass code
  if (lookup) {
    const cleanLookup = lookup.toUpperCase();
    const pass = await prisma.visitorPass.findFirst({
      where: {
        OR: [
          { code: { equals: cleanLookup, mode: "insensitive" } },
          { id: lookup },
          { visitorName: { contains: lookup, mode: "insensitive" } },
        ],
      },
      include: {
        hostUnit: {
          include: {
            building: true,
            residents: { where: { status: "Active" }, take: 1 },
          },
        },
      },
    });

    if (!pass) {
      return NextResponse.json(null);
    }

    const hostUnitStr = pass.hostUnit
      ? `${pass.hostUnit.building?.name ? pass.hostUnit.building.name + " - " : ""}Unit ${pass.hostUnit.unitNumber}`
      : "-";

    const vLog = await prisma.visitor.findFirst({
      where: { name: pass.visitorName, unitId: pass.hostUnitId },
      orderBy: { checkIn: "desc" },
    });

    return NextResponse.json({
      id: pass.id,
      code: pass.code,
      visitorName: pass.visitorName,
      phone: pass.phone,
      hostUnit: hostUnitStr,
      hostName: pass.hostUnit?.residents?.[0]?.name ?? null,
      vehicleNo: pass.vehicleNo,
      visitType: pass.type || "Guest",
      purpose: pass.purpose || "Visit",
      validFrom: d(pass.validFrom),
      validTo: d(pass.validTo),
      validFromAt: appISOString(pass.validFrom),
      validToAt: appISOString(pass.validTo),
      status: pass.status,
      checkInTime: vLog ? dt(vLog.checkIn) : (pass.status === "Checked In" ? dt(pass.updatedAt) : null),
      checkOutTime: vLog?.checkOut ? dt(vLog.checkOut) : (pass.status === "Checked Out" ? dt(pass.updatedAt) : null),
    });
  }

  const whereClause: any = {};
  if (statusParam && statusParam !== "All") {
    if (statusParam === "Delivery") {
      whereClause.type = "Delivery";
    } else {
      whereClause.status = statusParam;
    }
  }

  let passes = await prisma.visitorPass.findMany({
    where: whereClause,
    include: {
      hostUnit: {
        include: {
          building: true,
          residents: { where: { status: "Active" }, take: 1 },
        },
      },
    },
    orderBy: { validFrom: "desc" },
    take: 100,
  });

  // If no passes in DB yet, create initial realistic passes so gate staff can test right away
  if (passes.length === 0) {
    const firstUnit = await prisma.unit.findFirst({ include: { building: true, residents: true } });
    if (firstUnit) {
      const today = dayjs().startOf("day");
      await prisma.$transaction(async (tx) => {
        await tx.visitorPass.createMany({
          data: [
            {
              code: "VP-2024-0089",
              visitorName: "U Aung Min",
              phone: "09450123456",
              hostUnitId: firstUnit.id,
              vehicleNo: "3D-8821 (YGN)",
              purpose: "Family visit and dinner",
              validFrom: today.toDate(),
              validTo: today.endOf("day").toDate(),
              type: "Guest",
              status: "Active",
            },
            {
              code: "VP-2024-0090",
              visitorName: "Ko Myo (Fiber Net)",
              phone: "09972345678",
              hostUnitId: firstUnit.id,
              vehicleNo: "YGN-7C-1294",
              purpose: "Internet router maintenance",
              validFrom: today.toDate(),
              validTo: today.endOf("day").toDate(),
              type: "Contractor",
              status: "Active",
            },
            {
              code: "VP-2024-0091",
              visitorName: "Ko Zaw (FoodPanda)",
              phone: "09795112233",
              hostUnitId: firstUnit.id,
              vehicleNo: "12-W/9921",
              purpose: "Food Delivery",
              validFrom: today.toDate(),
              validTo: today.endOf("day").toDate(),
              type: "Delivery",
              status: "Active",
            },
          ],
        });
      });

      passes = await prisma.visitorPass.findMany({
        include: {
          hostUnit: {
            include: {
              building: true,
              residents: { where: { status: "Active" }, take: 1 },
            },
          },
        },
        orderBy: { validFrom: "desc" },
        take: 100,
      });
    }
  }

  const formatted = passes.map((pass) => {
    const hostUnitStr = pass.hostUnit
      ? `${pass.hostUnit.building?.name ? pass.hostUnit.building.name + " - " : ""}Unit ${pass.hostUnit.unitNumber}`
      : "-";

    return {
      id: pass.id,
      code: pass.code,
      visitorName: pass.visitorName,
      phone: pass.phone,
      hostUnit: hostUnitStr,
      hostName: pass.hostUnit?.residents?.[0]?.name ?? null,
      vehicleNo: pass.vehicleNo,
      visitType: pass.type || "Guest",
      purpose: pass.purpose || "Visit",
      validFrom: d(pass.validFrom),
      validTo: d(pass.validTo),
      validFromAt: appISOString(pass.validFrom),
      validToAt: appISOString(pass.validTo),
      status: pass.status,
      checkInTime: pass.status === "Checked In" ? dt(pass.updatedAt) : null,
      checkOutTime: pass.status === "Checked Out" ? dt(pass.updatedAt) : null,
    };
  });

  const filtered = search
    ? formatted.filter(
        (p) =>
          p.visitorName.toLowerCase().includes(search) ||
          p.code.toLowerCase().includes(search) ||
          p.hostUnit.toLowerCase().includes(search) ||
          (p.vehicleNo && p.vehicleNo.toLowerCase().includes(search)) ||
          p.visitType.toLowerCase().includes(search)
      )
    : formatted;

  return NextResponse.json(filtered);
});

const actionBody = z.object({
  id: z.string().min(1),
  action: z.enum(["check-in", "check-out"]),
});

export const POST = handle(async (req: Request) => {
  await requireStaff(req);
  const input = actionBody.parse(await req.json());

  const pass = await prisma.visitorPass.findUnique({
    where: { id: input.id },
    include: { hostUnit: true, doorCredential: { select: { id: true } } },
  });

  if (!pass) {
    throw new HttpError(404, "Visitor pass not found");
  }

  const now = new Date();
  if (input.action === "check-in") {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.visitorPass.updateMany({
        where: {
          id: pass.id,
          ...(pass.doorCredential ? { status: "Active", validFrom: { lte: now }, validTo: { gt: now } } : {}),
        },
        data: { status: "Checked In" },
      });
      if (!updated.count) throw new HttpError(409, "This pass cannot be checked in");
      await tx.visitor.create({
        data: {
          code: await nextCode(tx, "V"),
          name: pass.visitorName,
          phone: pass.phone,
          unitId: pass.hostUnitId,
          type: pass.type || "Guest",
          purpose: pass.purpose,
          checkIn: now,
          status: "Checked In",
        },
      });
    });
    return NextResponse.json({
      id: pass.id,
      code: pass.code,
      visitorName: pass.visitorName,
      status: "Checked In",
      checkInTime: dt(now),
    });
  } else {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.visitorPass.updateMany({
        where: {
          id: pass.id,
          ...(pass.doorCredential ? { status: { in: ["Active", "Checked In"] } } : {}),
        },
        data: { status: "Checked Out" },
      });
      if (!updated.count) throw new HttpError(409, "This pass cannot be checked out");
      await tx.visitor.updateMany({
        where: { name: pass.visitorName, unitId: pass.hostUnitId, status: "Checked In" },
        data: { status: "Checked Out", checkOut: now },
      });
    });
    return NextResponse.json({
      id: pass.id,
      code: pass.code,
      visitorName: pass.visitorName,
      status: "Checked Out",
      checkOutTime: dt(now),
    });
  }
});

