import { NextResponse } from "next/server";
import { appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { isManagerStaff, requireStaff } from "@/lib/server/mobile-auth";
import { serializeBooking } from "@/lib/server/mobile-bookings";
import { handle, HttpError } from "@/lib/server/session";
import { parkingPlate, visitorNameFromImage } from "@/lib/server/vip-recognition";

export const dynamic = "force-dynamic";

/**
 * Full operational overview for Manager staff on mobile:
 * all maintenance requests, all amenity bookings, and all VIP visitors.
 */
export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  if (!isManagerStaff(staff)) {
    throw new HttpError(403, "Manager permission required");
  }

  const [maintenanceRows, bookingRows, vipRows] = await Promise.all([
    prisma.maintenanceRequest.findMany({
      where: { category: { not: "VIP-Visitor" } },
      include: {
        unit: {
          include: {
            building: true,
            residents: { where: { status: "Active" }, take: 1 },
          },
        },
        technician: { select: { name: true } },
        staff: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { date: "desc" }],
      take: 100,
    }),
    prisma.amenityBooking.findMany({
      include: {
        resident: { select: { name: true, phone: true } },
        unit: { select: { unitNumber: true, building: { select: { name: true } } } },
      },
      orderBy: [{ startAt: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.maintenanceRequest.findMany({
      where: { category: "VIP-Visitor" },
      include: {
        unit: { select: { unitNumber: true, building: { select: { name: true } } } },
        vipVisitor: { select: { code: true, host: true, status: true, registeredAt: true, description: true } },
        vipIdentity: { select: { displayName: true } },
        visitorImage: { select: { fileName: true, path: true } },
      },
      orderBy: [{ createdAt: "desc" }, { date: "desc" }],
      take: 100,
    }),
  ]);

  const maintenanceRequests = maintenanceRows.map((r) => {
    const unitNum = r.unit?.unitNumber?.trim();
    const building = r.unit?.building?.name?.trim();
    const unitLabel = building && unitNum ? `${building} · Unit ${unitNum}` : unitNum ? `Unit ${unitNum}` : "Common Area";
    const resident = r.unit?.residents?.[0];
    return {
      id: r.id,
      code: r.code,
      category: r.category,
      description: r.description,
      priority: r.priority,
      status: r.status,
      unit: unitLabel,
      residentName: resident?.name ?? null,
      residentPhone: resident?.phone ?? null,
      assignedTo: r.staff?.name ?? r.technician?.name ?? null,
      date: appISOString(r.createdAt),
    };
  });

  const bookings = bookingRows.map((b) => {
    const base = serializeBooking(b);
    const unitNum = b.unit?.unitNumber?.trim();
    const building = b.unit?.building?.name?.trim();
    const unitLabel = building && unitNum ? `${building} · Unit ${unitNum}` : unitNum ? `Unit ${unitNum}` : null;
    return {
      ...base,
      kind: b.kind,
      residentName: b.resident?.name ?? null,
      residentPhone: b.resident?.phone ?? null,
      unit: unitLabel,
    };
  });

  const vipVisitors = vipRows.map((r) => {
    const unitNum = r.unit?.unitNumber?.trim();
    const building = r.unit?.building?.name?.trim();
    const unitLabel = building && unitNum ? `${building} · Unit ${unitNum}` : unitNum ? `Unit ${unitNum}` : "Condo";
    const desc = r.vipVisitor?.description ?? r.description;
    const carNoFromDesc = desc?.match(/Car\s*No:\s*([^·\n]+)/i)?.[1]?.trim();
    const nameFromDesc = desc?.match(/VIP:\s*([^·\n]+)/i)?.[1]?.trim();
    const isFaceHost = (r.vipVisitor?.host ?? "").toLowerCase() === "face";
    return {
      id: r.id,
      code: r.vipVisitor?.code ?? r.code,
      requestCode: r.code,
      visitorName: nameFromDesc || visitorNameFromImage(r.visitorImage?.fileName, r.vipIdentity?.displayName) || "VIP Visitor",
      host: r.vipVisitor?.host ?? null,
      unit: unitLabel,
      description: desc,
      status: r.vipVisitor?.status ?? r.status,
      plateNumber: carNoFromDesc || (isFaceHost ? null : parkingPlate(r.visitorImage?.fileName) || null),
      registeredAt: appISOString(r.vipVisitor?.registeredAt ?? r.date),
      imageUrl: r.visitorImage?.path ? `/api/vip-requests/${r.id}/image` : null,
    };
  });

  return NextResponse.json({
    maintenanceRequests,
    bookings,
    vipVisitors,
  });
});
