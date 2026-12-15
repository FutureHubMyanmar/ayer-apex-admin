import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { requireStaff } from "@/lib/server/mobile-auth";
import { serializeTask, taskAssignedTo, taskStaffInclude, updateStaffTask } from "@/lib/server/service-workflow";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const tasks = await prisma.workOrder.findMany({
    where: { ...taskAssignedTo(staff.id), request: { is: { category: "VIP-Visitor" } } },
    include: { request: { include: { unit: true } }, ...taskStaffInclude },
    orderBy: { createdAt: "desc" }, take: 100,
  });
  return NextResponse.json(tasks.map((task) => ({
    ...serializeTask(task), requestId: task.requestId, requestCode: task.request?.code,
    description: task.request?.description, unit: task.request?.unit?.unitNumber ?? "Condo",
    imageUrl: task.requestId ? `/api/vip-requests/${task.requestId}/image` : null,
  })));
});

const statusInput = z.object({ id: z.string().min(1), status: z.enum(["Pending", "In Progress", "Completed"]) });
export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const input = statusInput.parse(await req.json());
  const updated = await prisma.$transaction(async (tx) => {
    const task = await tx.workOrder.findFirst({ where: { id: input.id, ...taskAssignedTo(staff.id), request: { is: { category: "VIP-Visitor" } } }, select: { id: true } });
    if (!task) throw new HttpError(404, "VIP request not found");
    return updateStaffTask(tx, staff.id, task.id, input.status);
  });
  return NextResponse.json({ id: updated.id, status: updated.status });
});
