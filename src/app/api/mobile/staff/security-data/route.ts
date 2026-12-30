import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createVipVisit, lockVip, isVipStaff, vipMobileInclude } from "@/lib/server/vip-visit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { notifyDeliveryStatus } from "@/lib/server/delivery-notifications";
import { notifyVipStatus } from "@/lib/server/vip-notifications";
import { d, dt } from "@/lib/server/format";
import { isManagerStaff, isSecurityStaff, requireStaff } from "@/lib/server/mobile-auth";
import { handle, HttpError } from "@/lib/server/session";
import { parkingPlate, visitorNameFromImage } from "@/lib/server/vip-recognition";

export const dynamic = "force-dynamic";

function extractCarNo(description?: string | null, fileName?: string | null, host?: string | null): string | null {
  const match = description?.match(/Car\s*No:\s*([^·\n]+)/i);
  if (match && match[1].trim()) return match[1].trim();
  if (description && /Arriving:\s*Walk-in/i.test(description)) return null;
  if (host?.toLowerCase() === "face") return null;
  const fromFile = parkingPlate(fileName);
  return fromFile || null;
}

function extractVisitorName(description?: string | null, fileName?: string | null, displayName?: string | null): string {
  const fromDesc = description?.match(/VIP:\s*([^·\n]+)/i)?.[1]?.trim();
  if (fromDesc) return fromDesc;
  return visitorNameFromImage(fileName, displayName) ?? "VIP Visitor";
}

async function saveVipPhoto(requestId: string, photoBase64: string, fileNameHint: string) {
  const cleaned = photoBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "").trim();
  const buf = Buffer.from(cleaned, "base64");
  if (!buf.length) throw new HttpError(400, "Invalid photo data");
  if (buf.length > 8 * 1024 * 1024) throw new HttpError(400, "Photo must be under 8 MB");

  const dir = path.join(process.cwd(), "uploads", "vip-visitors");
  await mkdir(dir, { recursive: true });
  const safeBase = fileNameHint.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40) || "vip";
  const fileName = `${safeBase}_${Date.now()}.jpg`;
  const filePath = path.join(dir, `${requestId}_${fileName}`);
  await writeFile(filePath, buf);
  return { filePath, fileName, imageBase64: buf.toString("base64") };
}

/**
 * Complete Security Desk data for Security & Manager staff on mobile:
 * 1. Visitors (Visitor Passes)
 * 2. VIP Visitor visits
 * 3. Delivery Logs
 * 4. Approvals (VisitorApproval)
 * 5. History (Visitor check-in/out logs)
 */
export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  if (!isSecurityStaff(staff) && !isManagerStaff(staff)) {
    throw new HttpError(403, "Security permission required");
  }

  const [vipRows, passRows, deliveryRows, approvalRows, logRows] = await Promise.all([
    isVipStaff(staff) ? prisma.vipVisitor.findMany({
      include: vipMobileInclude,
      orderBy: [{ createdAt: "desc" }, { registeredAt: "desc" }], take: 100,
    }) : [],
    prisma.visitorPass.findMany({
      include: {
        hostUnit: {
          include: {
            building: true,
            residents: { where: { status: "Active" }, take: 1 },
          },
        },
      },
      orderBy: [{ createdAt: "desc" }, { validFrom: "desc" }],
      take: 100,
    }),
    prisma.delivery.findMany({
      include: {
        unit: {
          include: {
            building: true,
            residents: { where: { status: "Active" }, orderBy: { createdAt: "asc" }, take: 1 },
          },
        },
      },
      orderBy: [{ arrival: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.visitorApproval.findMany({
      include: {
        hostUnit: {
          include: {
            building: true,
            residents: { where: { status: "Active" }, orderBy: { createdAt: "asc" }, take: 1 },
          },
        },
      },
      orderBy: [{ requestedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.visitor.findMany({
      include: {
        unit: { select: { unitNumber: true, building: { select: { name: true } } } },
      },
      orderBy: { checkIn: "desc" },
      take: 100,
    }),
  ]);

  const vipVisitors = vipRows.map((r) => {
    const unitNum = r.unit?.unitNumber?.trim();
    const building = r.unit?.building?.name?.trim();
    const unitLabel = building && unitNum ? `${building} · Unit ${unitNum}` : unitNum ? `Unit ${unitNum}` : "Condo";
    const desc = r.description;
    const hostFromDesc = desc?.match(/Host:\s*([^·\n]+)/i)?.[1]?.trim();
    return {
      id: r.id,
      code: r.code,
      requestCode: r.code,
      visitorName: extractVisitorName(desc, r.visitorImage?.fileName, r.vipIdentity?.displayName),
      host: hostFromDesc || r.host || null,
      unit: unitLabel,
      description: desc,
      status: r.status,
      plateNumber: extractCarNo(desc, r.visitorImage?.fileName, r.host),
      registeredAt: appISOString(r.registeredAt),
      imageUrl: r.visitorImage?.path ? `/api/vip-requests/${r.id}/image` : null,
    };
  });

  const visitorPasses = passRows.map((pass) => {
    const hostUnitStr = pass.hostUnit
      ? `${pass.hostUnit.building?.name ? `${pass.hostUnit.building.name} - ` : ""}Unit ${pass.hostUnit.unitNumber}`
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

  const deliveries = deliveryRows.map((dl) => {
    const unitNum = dl.unit?.unitNumber?.trim();
    const building = dl.unit?.building?.name?.trim();
    const unitLabel = building && unitNum ? `${building} · Unit ${unitNum}` : unitNum ? `Unit ${unitNum}` : "-";
    return {
      id: dl.id,
      code: dl.code,
      company: dl.company,
      driverName: dl.driverName ?? null,
      phone: dl.phone ?? null,
      unit: unitLabel,
      recipientName: dl.recipientName ?? dl.unit?.residents?.[0]?.name ?? null,
      item: dl.item,
      gate: dl.gate,
      arrival: appISOString(dl.arrival),
      departure: dl.departure ? appISOString(dl.departure) : null,
      status: dl.status,
    };
  });

  const approvals = approvalRows.map((ap) => {
    const unitNum = ap.hostUnit?.unitNumber?.trim();
    const building = ap.hostUnit?.building?.name?.trim();
    const unitLabel = building && unitNum ? `${building} · Unit ${unitNum}` : unitNum ? `Unit ${unitNum}` : "-";
    return {
      id: ap.id,
      code: ap.code,
      visitorName: ap.visitorName,
      hostUnit: unitLabel,
      hostName: ap.hostUnit?.residents?.[0]?.name ?? null,
      gate: ap.gate,
      purpose: ap.purpose ?? null,
      notes: ap.notes ?? null,
      securityOfficer: ap.securityOfficer ?? null,
      requestedAt: appISOString(ap.requestedAt),
      status: ap.status,
    };
  });

  const visitorLogs = logRows.map((v) => {
    const unitNum = v.unit?.unitNumber?.trim();
    const building = v.unit?.building?.name?.trim();
    const unitLabel = building && unitNum ? `${building} · Unit ${unitNum}` : unitNum ? `Unit ${unitNum}` : "-";
    return {
      id: v.id,
      code: v.code,
      name: v.name,
      phone: v.phone,
      unit: unitLabel,
      type: v.type,
      purpose: v.purpose,
      status: v.status,
      checkIn: appISOString(v.checkIn),
      checkOut: v.checkOut ? appISOString(v.checkOut) : null,
    };
  });

  return NextResponse.json({
    visitorPasses,
    vipVisitors,
    deliveries,
    approvals,
    visitorLogs,
  });
});

const createVipBody = z.object({
  visitorName: z.string().trim().min(1, "Visitor name is required").max(120),
  withCar: z.boolean().optional().default(false),
  carNo: z.string().trim().max(60).optional().default(""),
  host: z.string().trim().max(120).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
  photoBase64: z.string().optional(),
});

/** Creates a VIP Visitor arrival report from Security / Manager mobile (with optional Car No & Photo). */
export const POST = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  if (!isSecurityStaff(staff) && !isManagerStaff(staff)) {
    throw new HttpError(403, "Security permission required");
  }
  if (!isVipStaff(staff)) throw new HttpError(403, "Manager or Security staff required");
  const input = createVipBody.parse(await req.json());
  const carNo = input.carNo.trim();
  const isWithCar = Boolean(input.withCar || carNo);
  const parts = [
    `VIP: ${input.visitorName}`,
    isWithCar ? `Arriving: With Car` : `Arriving: Walk-in`,
    ...(carNo ? [`Car No: ${carNo}`] : []),
    ...(input.host ? [`Host: ${input.host}`] : []),
    ...(input.notes ? [input.notes] : []),
    `Reported by ${staff.name}`,
  ];
  const description = parts.join(" · ");

  const created = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const vip = await createVipVisit(tx, {
      description, registeredAt: now, staffId: staff.id, host: isWithCar ? "LPR" : "Face",
    });
    if (input.photoBase64?.trim()) {
      const { filePath, fileName, imageBase64 } = await saveVipPhoto(vip.id, input.photoBase64, carNo || input.visitorName);
      await tx.visitorImageImport.create({ data: { path: filePath, imageBase64, requestId: vip.id, fileName } });
    }
    await notifyVipStatus(
      tx,
      {
        requestId: vip.id,
        code: vip.code,
        visitorName: input.visitorName,
        host: input.host || vip.host,
        plateNumber: carNo || null,
        location: "Condo",
        status: "Arrived",
        capturedAt: now,
      },
      staff.name,
    );
    return { id: vip.id, code: vip.code, status: vip.status };
  });
  return NextResponse.json(
    created,
    { status: 201 },
  );
});

const patchBody = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("approval"),
    id: z.string().min(1),
    status: z.enum(["Approved", "Rejected"]),
  }),
  z.object({
    kind: z.literal("delivery"),
    id: z.string().min(1),
    status: z.enum(["Arrived", "Delivered", "Returned"]),
  }),
  z.object({
    kind: z.literal("vip"),
    id: z.string().min(1),
    status: z.enum(["Pending", "Picked Up", "Completed", "Cancelled"]).optional(),
    carNo: z.string().trim().max(60).optional(),
    photoBase64: z.string().optional(),
  }),
]);

/**
 * Lets Security & Managers:
 * - Approve / Reject Visitor Approvals
 * - Mark Delivery Logs as Delivered / Departed
 * - Pick Up / Complete / Cancel VIP Visitor visits, update Car No, or attach a Photo
 */
export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  if (!isSecurityStaff(staff) && !isManagerStaff(staff)) {
    throw new HttpError(403, "Security permission required");
  }
  const input = patchBody.parse(await req.json());

  if (input.kind === "approval") {
    const existing = await prisma.visitorApproval.findUnique({ where: { id: input.id } });
    if (!existing) throw new HttpError(404, "Approval request not found");
    const updated = await prisma.visitorApproval.update({
      where: { id: input.id },
      data: { status: input.status, securityOfficer: staff.name },
    });
    return NextResponse.json({ id: updated.id, status: updated.status, securityOfficer: updated.securityOfficer });
  }

  if (input.kind === "delivery") {
    const existing = await prisma.delivery.findUnique({
      where: { id: input.id },
      include: { unit: { select: { unitNumber: true } } },
    });
    if (!existing) throw new HttpError(404, "Delivery record not found");
    const isFinished = input.status === "Delivered" || input.status === "Returned";
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.delivery.update({
        where: { id: input.id },
        data: {
          status: input.status,
          ...(input.status === "Arrived" ? { arrival: new Date() } : {}),
          ...(isFinished ? { departure: existing.departure ?? new Date() } : {}),
        },
      });
      if (existing.status !== input.status) {
        await notifyDeliveryStatus(
          tx,
          {
            id: row.id,
            code: row.code,
            company: row.company,
            item: row.item,
            gate: row.gate,
            status: row.status,
            unitId: row.unitId,
            unitNumber: existing.unit?.unitNumber ?? null,
            recipientName: row.recipientName,
          },
          staff.name,
        );
      }
      return row;
    });
    return NextResponse.json({
      id: updated.id,
      status: updated.status,
      arrival: appISOString(updated.arrival),
      departure: updated.departure ? appISOString(updated.departure) : null,
    });
  }

  // kind === "vip"
  if (!isVipStaff(staff)) throw new HttpError(403, "Manager or Security staff required");
  const result = await prisma.$transaction(async (tx) => {
    await lockVip(tx, input.id);
    const visit = await tx.vipVisitor.findUnique({ where: { id: input.id }, include: vipMobileInclude });
    if (!visit) throw new HttpError(404, "VIP visitor record not found");

    let nextDescription = visit.description;
    if (input.carNo !== undefined && input.carNo.trim().length > 0) {
      const cleanCar = input.carNo.trim();
      if (/Car\s*No:\s*[^·\n]+/i.test(nextDescription)) {
        nextDescription = nextDescription.replace(/Car\s*No:\s*[^·\n]+/i, `Car No: ${cleanCar}`);
      } else {
        nextDescription = `${nextDescription} · Car No: ${cleanCar}`;
      }
    }

    const prevStatus = visit.status;
    const nextStatus = input.status ?? prevStatus;

    await tx.vipVisitor.update({ where: { id: visit.id }, data: {
      status: nextStatus, description: nextDescription,
      wasPickedUp: nextStatus === "Picked Up" ? true : undefined,
    } });
    if (nextStatus === "Completed" || nextStatus === "Cancelled") {
      await tx.workOrder.updateMany({
        where: { vipId: visit.id, status: { notIn: ["Completed", "Cancelled"] } },
        data: { status: nextStatus },
      });
    }
    if (nextStatus !== prevStatus) {
      await notifyVipStatus(
        tx,
        {
          requestId: visit.id,
          code: visit.code,
          visitorName: extractVisitorName(
            nextDescription,
            visit.visitorImage?.fileName,
            visit.vipIdentity?.displayName,
          ),
          host: nextDescription.match(/Host:\s*([^·\n]+)/i)?.[1]?.trim() || visit.host,
          plateNumber: extractCarNo(
            nextDescription,
            visit.visitorImage?.fileName,
            visit.host,
          ),
          location: "Condo",
          status: nextStatus,
          capturedAt: visit.registeredAt,
        },
        staff.name,
      );
    }

    if (input.photoBase64 && input.photoBase64.trim().length > 0) {
      const { filePath, fileName, imageBase64 } = await saveVipPhoto(
        visit.id,
        input.photoBase64,
        input.carNo?.trim() || "vip",
      );
      const photo = { path: filePath, fileName, imageBase64 };
      await tx.visitorImageImport.upsert({
        where: { requestId: visit.id },
        create: { ...photo, requestId: visit.id },
        update: photo,
      });
    }

    return {
      id: visit.id,
      status: nextStatus,
      description: nextDescription,
      imageUrl: input.photoBase64 || visit.visitorImage ? `/api/vip-requests/${visit.id}/image` : null,
    };
  });
  return NextResponse.json(result);
});
