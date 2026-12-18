import { parkingPlate, visitorNameFromImage } from "@/lib/server/vip-recognition";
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
      vipIdentity: { select: { displayName: true } }, vipVisitor: { select: { host: true, registeredAt: true } } } }, ...taskStaffInclude },
    orderBy: [{ request: { date: "desc" } }, { createdAt: "desc" }], take: 100,
  });
  return NextResponse.json(tasks.map((task) => ({
    ...serializeTask(task), requestId: task.requestId, requestCode: task.request?.code,
    ...(task.location === "Parking" && {
      plateNumber: parkingPlate(task.request?.visitorImage?.fileName),
      parkingStatus: task.status === "Completed" ? "Done" : task.status,
    }),
    visitorName: visitorNameFromImage(task.request?.visitorImage?.fileName, task.request?.vipIdentity?.displayName),
    host: task.request?.vipVisitor?.host ?? null, capturedAt: task.request?.vipVisitor?.registeredAt ?? task.request?.date,
    description: task.request?.description, unit: task.request?.unit?.unitNumber ?? "Condo",
    imageUrl: task.requestId ? `/api/vip-requests/${task.requestId}/image` : null,
  })));
});

const statusInput = z.object({ id: z.string().min(1), status: z.enum(["Pending", "In Progress", "Completed", "Done"]) });
export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const input = statusInput.parse(await req.json());
  const updated = await prisma.$transaction(async (tx) => {
    const task = await tx.workOrder.findFirst({ where: { id: input.id, ...taskAssignedTo(staff.id), request: { is: { category: "VIP-Visitor" } } }, select: { id: true, location: true } });
    if (!task) throw new HttpError(404, "VIP request not found");
    if (task.location === "Parking" && input.status === "In Progress") throw new HttpError(400, "Parking tasks use Pending or Done");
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
    return result;
  });
  return NextResponse.json({ id: updated.id, status: updated.status,
    ...(updated.location === "Parking" && { parkingStatus: updated.status === "Completed" ? "Done" : updated.status }),
  });
});
