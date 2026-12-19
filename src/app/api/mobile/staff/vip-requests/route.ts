import { isVipParkingImage, parkingPlate, visitorNameFromImage } from "@/lib/server/vip-recognition";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { isManagerStaff, isSecurityStaff, requireStaff } from "@/lib/server/mobile-auth";
import { nextCode } from "@/lib/server/codes";
import { rolePermissions } from "@/lib/service-permissions";
import { serializeTask, taskAssignedTo, taskStaffInclude, updateStaffTask } from "@/lib/server/service-workflow";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const tasks = await prisma.workOrder.findMany({
    where: {
      ...(isManagerStaff(staff) || isSecurityStaff(staff) ? {} : taskAssignedTo(staff.id)),
      request: { is: { category: "VIP-Visitor" } },
    },
    include: { request: { include: { unit: true, visitorImage: { select: { fileName: true } },
      vipIdentity: { select: { displayName: true } }, vipVisitor: { select: { host: true, registeredAt: true } } } }, parkingBill: { select: { id: true, amount: true } }, ...taskStaffInclude },
    orderBy: [{ request: { date: "desc" } }, { createdAt: "desc" }], take: 100,
  });
  return NextResponse.json(tasks.map((task) => ({
    ...serializeTask(task), requestId: task.requestId, requestCode: task.request?.code,
    ...(task.location === "Parking" && {
      plateNumber: parkingPlate(task.request?.visitorImage?.fileName),
      parkingAmount: task.parkingBill?.amount.toNumber() ?? null,
      parkingBillId: task.parkingBill?.id ?? null,
      parkingStatus: task.status === "Completed" ? "Done" : task.status,
    }),
    visitorName: visitorNameFromImage(task.request?.visitorImage?.fileName, task.request?.vipIdentity?.displayName),
    host: task.request?.vipVisitor?.host ?? null, capturedAt: task.request?.vipVisitor?.registeredAt ?? task.request?.date,
    description: task.request?.description, unit: task.request?.unit?.unitNumber ?? "Condo",
    imageUrl: task.requestId ? `/api/vip-requests/${task.requestId}/image` : null,
  })));
});

const STANDARD_PARKING_AMOUNT = 2000;

const statusInput = z.object({
  id: z.string().min(1),
  status: z.enum(["Pending", "In Progress", "Completed", "Done"]),
});
export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const input = statusInput.parse(await req.json());
  const { result: updated, bill } = await prisma.$transaction(async (tx) => {
    const completing = input.status === "Done" || input.status === "Completed";
    const task = await tx.workOrder.findFirst({ where: { id: input.id, ...taskAssignedTo(staff.id), request: { is: { category: "VIP-Visitor" } } }, include: { request: { include: { visitorImage: { select: { fileName: true, path: true } } } } } });
    if (!task) throw new HttpError(404, "VIP request not found");
    if (task.location === "Parking" && input.status === "In Progress") throw new HttpError(400, "Parking tasks use Pending or Done");
    let bill = null;
    const isParkingStaff = staff.staffType?.status === "Active" &&
      staff.staffType.name.trim().toLowerCase() === "parking";
    if (isParkingStaff && task.location === "Parking" && completing) {
      // Lock the task before recording the bill so retries cannot create a second charge.
      await tx.$queryRaw`SELECT id FROM "WorkOrder" WHERE id = ${task.id} FOR UPDATE`;
      bill = await tx.parkingFee.findUnique({ where: { workOrderId: task.id } });
      if (!bill) {
        const plateNumber = parkingPlate(task.request?.visitorImage?.fileName);
        const vehicles = plateNumber ? await tx.vehicle.findMany({
          where: { plateNumber: { equals: plateNumber, mode: "insensitive" } },
          select: { id: true, slotId: true }, take: 2,
        }) : [];
        const vehicle = vehicles.length === 1 ? vehicles[0] : undefined;
        bill = await tx.parkingFee.create({ data: {
          code: await nextCode(tx, "PKB-{YEAR}"), workOrderId: task.id, type: "Parking Task",
          amount: isVipParkingImage(task.request?.visitorImage?.path) ? 0 : STANDARD_PARKING_AMOUNT, status: "Unpaid", plateNumber: plateNumber || null,
          recordedBy: staff.name, arrivedAt: task.request?.date ?? task.date,
          vehicleId: vehicle?.id, slotId: vehicle?.slotId,
        } });
      }
    }
    const current = bill ? await tx.workOrder.findUniqueOrThrow({ where: { id: task.id } }) : task;
    if (bill && current.status === "Completed") return { result: current, bill };
    const result = await updateStaffTask(tx, staff.id, task.id, input.status === "Done" ? "Completed" : input.status);
    if (result.status === "Completed" && result.requestId) {
      const admins = await tx.user.findMany({
        where: { status: "Active", role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } } },
        include: { role: true },
      });
      for (const admin of admins) {
        if (!rolePermissions(admin.role?.permissions).includes("maintenance")) continue;
        await tx.notification.create({ data: {
          code: await nextCode(tx, "NOT"), userId: admin.id, requestId: result.requestId,
          type: "TASK_COMPLETED", title: "VIP task completed", message: `${result.code} was completed by ${staff.name}.`,
        } });
      }
    }
    return { result, bill };
  });
  return NextResponse.json({ id: updated.id, status: updated.status,
    ...(bill && { parkingBillId: bill.id, parkingAmount: bill.amount.toNumber() }),
    ...(updated.location === "Parking" && { parkingStatus: updated.status === "Completed" ? "Done" : updated.status }),
  });
});
