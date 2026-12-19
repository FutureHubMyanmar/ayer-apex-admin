import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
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
    const desc = r.vipVisitor?.description ?? r.description;
    const hostFromDesc = desc?.match(/Host:\s*([^·\n]+)/i)?.[1]?.trim();
    return {
      id: r.id,
      code: r.vipVisitor?.code ?? r.code,
      requestCode: r.code,
      visitorName: extractVisitorName(desc, r.visitorImage?.fileName, r.vipIdentity?.displayName),
      host: hostFromDesc || r.vipVisitor?.host || null,
      unit: unitLabel,
      description: desc,
      status: r.vipVisitor?.status ?? r.status,
      plateNumber: extractCarNo(desc, r.visitorImage?.fileName, r.vipVisitor?.host),
      registeredAt: appISOString(r.vipVisitor?.registeredAt ?? r.date),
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
    const reqCode = await nextCode(tx, "REQ");
    const now = new Date();
    // Creating MaintenanceRequest with category "VIP-Visitor" automatically runs the
    // Postgres triggers (set_vip_visitor_code -> VIP-XXX and sync_vip_visitor -> inserts vip_visitor).
    const request = await tx.maintenanceRequest.create({
      data: {
        code: reqCode,
        category: "VIP-Visitor",
        categories: ["vip-visitor"],
        description,
        priority: "High",
        status: "Pending",
        approvedAt: now,
        date: now,
        staffId: staff.id,
      },
    });
    // vip_visitor.host CHECK constraint only allows 'Face' or 'LPR'.
    const vip = await tx.vipVisitor.update({
      where: { requestId: request.id },
      data: {
        host: isWithCar ? "LPR" : "Face",
      },
    });

    await notifyVipStatus(
      tx,
      {
        requestId: request.id,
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
    return { request, vip };
  });

  if (input.photoBase64 && input.photoBase64.trim().length > 0) {
    const { filePath, fileName, imageBase64 } = await saveVipPhoto(
      created.request.id,
      input.photoBase64,
      carNo || input.visitorName,
    );
    await prisma.visitorImageImport.create({
      data: {
        path: filePath, imageBase64,
        requestId: created.request.id,
        fileName,
      },
    });
  }

  return NextResponse.json(
    {
      id: created.request.id,
      code: created.vip.code,
      status: created.vip.status,
    },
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
  const existingReq = await prisma.maintenanceRequest.findFirst({
    where: { id: input.id, category: "VIP-Visitor" },
    include: { vipVisitor: true, visitorImage: { select: { path: true, fileName: true } }, vipIdentity: { select: { displayName: true } } },
  });
  if (!existingReq) throw new HttpError(404, "VIP visitor record not found");

  let nextDescription = existingReq.vipVisitor?.description ?? existingReq.description;
  if (input.carNo !== undefined && input.carNo.trim().length > 0) {
    const cleanCar = input.carNo.trim();
    if (/Car\s*No:\s*[^·\n]+/i.test(nextDescription)) {
      nextDescription = nextDescription.replace(/Car\s*No:\s*[^·\n]+/i, `Car No: ${cleanCar}`);
    } else {
      nextDescription = `${nextDescription} · Car No: ${cleanCar}`;
    }
  }

  const prevStatus = existingReq.vipVisitor?.status ?? existingReq.status;
  const nextStatus = input.status ?? prevStatus;

  await prisma.$transaction(async (tx) => {
    await tx.maintenanceRequest.update({
      where: { id: existingReq.id },
      data: {
        status: nextStatus,
        description: nextDescription,
      },
    });
    if (existingReq.vipVisitor) {
      await tx.vipVisitor.update({
        where: { requestId: existingReq.id },
        data: {
          status: nextStatus,
          description: nextDescription,
        },
      });
    }
    if (nextStatus === "Completed" || nextStatus === "Cancelled") {
      await tx.workOrder.updateMany({
        where: { requestId: existingReq.id, status: { notIn: ["Completed", "Cancelled"] } },
        data: { status: nextStatus },
      });
    }
    if (nextStatus !== prevStatus) {
      await notifyVipStatus(
        tx,
        {
          requestId: existingReq.id,
          code: existingReq.vipVisitor?.code ?? existingReq.code,
          visitorName: extractVisitorName(
            nextDescription,
            existingReq.visitorImage?.fileName,
            existingReq.vipIdentity?.displayName,
          ),
          host: existingReq.vipVisitor?.host ?? null,
          plateNumber: extractCarNo(
            nextDescription,
            existingReq.visitorImage?.fileName,
            existingReq.vipVisitor?.host,
          ),
          location: "Condo",
          status: nextStatus,
        },
        staff.name,
      );
    }
  });

  if (input.photoBase64 && input.photoBase64.trim().length > 0) {
    const { filePath, fileName, imageBase64 } = await saveVipPhoto(
      existingReq.id,
      input.photoBase64,
      input.carNo?.trim() || "vip",
    );
    const photo = { path: filePath, fileName, imageBase64 };
    await prisma.visitorImageImport.upsert({
      where: { requestId: existingReq.id },
      create: { ...photo, requestId: existingReq.id },
      update: photo,
    });
  }

  return NextResponse.json({
    id: existingReq.id,
    status: nextStatus,
    description: nextDescription,
    imageUrl: input.photoBase64 || existingReq.visitorImage ? `/api/vip-requests/${existingReq.id}/image` : null,
  });
});
