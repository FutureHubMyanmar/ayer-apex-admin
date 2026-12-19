import { NextResponse } from "next/server";
import { z } from "zod";
import { appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { isManagerStaff, requireStaff } from "@/lib/server/mobile-auth";
import { formatBookingNotificationCopy, serializeBooking } from "@/lib/server/mobile-bookings";
import { getResidentFcmToken, sendPushToResident } from "@/lib/server/push-notification";
import {
  afterRequestWrite,
  afterTaskWrite,
  prepareRequest,
  prepareTask,
  serializeTask,
  taskStaffInclude,
} from "@/lib/server/service-workflow";
import { handle, HttpError } from "@/lib/server/session";
import { getServicePhotoUrls } from "@/lib/server/service-photos";
import { parkingPlate, visitorNameFromImage } from "@/lib/server/vip-recognition";

export const dynamic = "force-dynamic";

/**
 * Full operational overview for Manager staff on mobile:
 * all maintenance requests, all amenity bookings, all VIP visitors, and assignable servicers.
 */
export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  if (!isManagerStaff(staff)) {
    throw new HttpError(403, "Manager permission required");
  }

  const [maintenanceRows, bookingRows, vipRows, servicerRows] = await Promise.all([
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
        workOrders: {
          include: { ...taskStaffInclude, technician: { select: { name: true } } },
          orderBy: { createdAt: "asc" },
        },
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
    prisma.staff.findMany({
      where: {
        status: "Active",
        staffType: {
          is: {
            status: "Active",
            name: { notIn: ["Security", "Security Guard", "Parking"], mode: "insensitive" },
          },
        },
      },
      include: { staffType: { select: { name: true } } },
      orderBy: { name: "asc" },
      take: 100,
    }),
  ]);

  const maintenanceRequests = await Promise.all(
    maintenanceRows.map(async (r) => {
      const unitNum = r.unit?.unitNumber?.trim();
      const building = r.unit?.building?.name?.trim();
      const unitLabel = building && unitNum ? `${building} · Unit ${unitNum}` : unitNum ? `Unit ${unitNum}` : "Common Area";
      const resident = r.unit?.residents?.[0];
      const taskAssignees = [
        ...new Set(
          (r.workOrders ?? [])
            .filter((t) => t.status !== "Cancelled")
            .map((t) => serializeTask(t).assignedTo)
            .filter((name: string) => name && name !== "Unassigned"),
        ),
      ];
      const assignedTo =
        taskAssignees.join(", ") || r.staff?.name || r.technician?.name || null;
      const photos = await getServicePhotoUrls(r.id);
      return {
        id: r.id,
        code: r.code,
        category: r.category,
        description: r.description,
        priority: r.priority,
        status: r.status,
        approved: Boolean(r.approvedAt),
        unit: unitLabel,
        residentName: resident?.name ?? null,
        residentPhone: resident?.phone ?? null,
        assignedTo,
        date: appISOString(r.createdAt),
        startPhoto: photos.startPhoto,
        completionPhoto: photos.completionPhoto,
      };
    }),
  );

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

  const servicers = servicerRows.map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    department: s.department ?? null,
    position: s.position ?? null,
    staffType: s.staffType?.name ?? null,
  }));

  return NextResponse.json({
    maintenanceRequests,
    bookings,
    vipVisitors,
    servicers,
  });
});

const patchBody = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("maintenance"),
    id: z.string().min(1),
    action: z.enum(["approve_assign"]),
    staffId: z.string().min(1, "Please select a servicer"),
  }),
  z.object({
    kind: z.literal("booking"),
    id: z.string().min(1),
    action: z.enum(["approve", "reject"]),
  }),
]);

/**
 * Lets a Manager on mobile:
 * - Approve a MaintenanceRequest and assign it to an active Servicer
 * - Approve (Confirmed) or Reject (Rejected) a Pending AmenityBooking
 */
export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  if (!isManagerStaff(staff)) {
    throw new HttpError(403, "Manager permission required");
  }
  const input = patchBody.parse(await req.json());

  if (input.kind === "booking") {
    const nextStatus = input.action === "approve" ? "Confirmed" : "Rejected";
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.amenityBooking.findUnique({
        where: { id: input.id },
        include: {
          resident: { select: { id: true, name: true } },
          unit: { select: { unitNumber: true } },
        },
      });
      if (!existing) throw new HttpError(404, "Booking not found");
      if (["Cancelled", "Completed"].includes(existing.status)) {
        throw new HttpError(400, "Closed bookings cannot be updated");
      }

      const saved = await tx.amenityBooking.update({
        where: { id: existing.id },
        data: { status: nextStatus },
      });

      const now = new Date();
      const unitNum = existing.unit?.unitNumber?.trim();
      const title =
        nextStatus === "Confirmed"
          ? `Booking confirmed (${saved.code})`
          : `Booking rejected (${saved.code})`;
      const message = `${saved.room} booking${existing.resident?.name ? ` for ${existing.resident.name}` : ""}${unitNum ? ` (Unit ${unitNum})` : ""} was ${nextStatus.toLowerCase()} by ${staff.name}.`;

      const users = await tx.user.findMany({
        where: {
          status: "Active",
          role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } },
        },
        select: { id: true },
      });
      for (const user of users) {
        await tx.notification.create({
          data: {
            code: await nextCode(tx, "NOT"),
            userId: user.id,
            type: "BOOKING_UPDATED",
            title,
            message,
            createdAt: now,
          },
        });
      }
      return saved;
    });

    if (updated.residentId) {
      const copy = formatBookingNotificationCopy(updated);
      void (async () => {
        const token = await getResidentFcmToken(updated.residentId!);
        if (!token) return;
        await sendPushToResident({
          residentId: updated.residentId!,
          title: copy.title,
          body: copy.message,
          data: {
            type: "BOOKING_UPDATED",
            recipientRole: "resident",
            bookingId: updated.id,
            bookingCode: updated.code,
            status: updated.status,
          },
        });
      })().catch((err) => console.error("[PushNotification] Resident booking push failed:", err));
    }

    return NextResponse.json({
      id: updated.id,
      code: updated.code,
      status: updated.status,
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.maintenanceRequest.findFirst({
      where: { id: input.id, category: { not: "VIP-Visitor" } },
      include: { unit: { select: { unitNumber: true } } },
    });
    if (!existing) throw new HttpError(404, "Maintenance request not found");
    if (["Completed", "Cancelled", "Declined"].includes(existing.status)) {
      throw new HttpError(400, "Closed requests cannot be assigned");
    }

    const targetServicer = await tx.staff.findFirst({
      where: { id: input.staffId, status: "Active" },
      select: { id: true, name: true },
    });
    if (!targetServicer) throw new HttpError(400, "Selected servicer is not active");

    let currentRequest = existing;
    if (!existing.approvedAt) {
      const prepared = await prepareRequest({ approve: true }, tx, existing);
      currentRequest = await tx.maintenanceRequest.update({
        where: { id: existing.id },
        data: prepared,
        include: { unit: { select: { unitNumber: true } } },
      });
      await afterRequestWrite(tx, currentRequest, existing);
    }

    // Ensure at least one open WorkOrder exists, then assign the chosen servicer.
    let tasks = await tx.workOrder.findMany({
      where: {
        requestId: currentRequest.id,
        status: { notIn: ["Completed", "Cancelled"] },
      },
      include: { assignees: { select: { staffId: true } } },
      orderBy: { createdAt: "asc" },
    });

    if (!tasks.length) {
      const createdTask = await tx.workOrder.create({
        data: {
          code: await nextCode(tx, "WO"),
          requestId: currentRequest.id,
          category: currentRequest.category,
          task: `${currentRequest.category}: ${currentRequest.description}`,
          location: currentRequest.unit?.unitNumber ?? "Common area",
          priority: currentRequest.priority,
          status: "Pending",
        },
        include: { assignees: { select: { staffId: true } } },
      });
      tasks = [createdTask];
    }

    for (const wo of tasks) {
      const existingIds = wo.assignees.map((a) => a.staffId);
      const nextIds = [...new Set([...existingIds, targetServicer.id])];
      const beforeSnapshot = { ...wo };
      const data = await prepareTask(
        { staffId: wo.staffId ?? targetServicer.id, staffIds: nextIds },
        tx,
        beforeSnapshot,
      );
      const updatedWo = await tx.workOrder.update({
        where: { id: wo.id },
        data,
      });
      await afterTaskWrite(tx, updatedWo, beforeSnapshot, undefined, staff.id);
    }

    await tx.maintenanceRequest.update({
      where: { id: currentRequest.id },
      data: { staffId: targetServicer.id },
    });

    return {
      id: currentRequest.id,
      status: currentRequest.status,
      approved: true,
      assignedTo: targetServicer.name,
    };
  });

  return NextResponse.json(result);
});
