import {mobileModuleWhere,mobileDomainWrite} from "@/lib/server/native-modules";
import {staffModuleActor} from "@/lib/server/mobile-auth";
import { visitorNameFromImage } from "@/lib/server/vip-recognition";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { isVipStaff } from "@/lib/server/vip-visit";
import { requireStaff } from "@/lib/server/mobile-auth";
import { isParkingStaff, updateParkingTask } from "@/lib/server/parking-arrival";
import { serializeTask, taskAssignedTo, taskStaffInclude, updateStaffTask } from "@/lib/server/service-workflow";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const parking = isParkingStaff(staff);
  if (!parking && !isVipStaff(staff)) return NextResponse.json([]);
  const visible=parking?undefined:await mobileModuleWhere("work-orders",staffModuleActor(staff));
  const tasks = await prisma.workOrder.findMany({
    where: parking ? { ...taskAssignedTo(staff.id), parkingId: { not: null } } : {id:visible,vipId: { not: null } },
    include: {
      parking: { select: { code: true, arrivedAt: true, plateNumber: true } },
      vip: { include: { unit: true, visitorImage: { select: { fileName: true } },
      vipIdentity: { select: { displayName: true } } } }, parkingBill: { select: { id: true, amount: true } }, ...taskStaffInclude },
    orderBy: parking ? [{ parking: { arrivedAt: "desc" } }] : [{ vip: { registeredAt: "desc" } }, { createdAt: "desc" }], take: 100,
  });
  return NextResponse.json(tasks.map((task) => ({
    ...serializeTask(task), requestId: task.vipId, requestCode: task.vip?.code,
    visitorName: task.vip?.description.match(/VIP:\s*([^·\n]+)/i)?.[1]?.trim() || visitorNameFromImage(task.vip?.visitorImage?.fileName, task.vip?.vipIdentity?.displayName),
    host: task.vip?.host ?? null, capturedAt: task.vip?.registeredAt,
    description: task.vip?.description, unit: task.vip?.unit?.unitNumber ?? "Condo",
    imageUrl: task.vipId ? `/api/vip-requests/${task.vipId}/image` : null,
    ...(task.parking && {
      requestId: task.parkingId, requestCode: task.parking.code, category: "VIP-Visitor",
      plateNumber: task.parking.plateNumber, visitorName: task.parking.plateNumber, host: "LPR",
      capturedAt: task.parking.arrivedAt, description: task.task,
      imageUrl: "/api/vip-requests/" + task.parkingId + "/image",
      parkingAmount: task.parkingBill?.amount.toNumber() ?? null,
      parkingBillId: task.parkingBill?.id ?? null,
      parkingStatus: task.status === "Completed" ? "Done" : task.status,
    }),
  })));
});


const statusInput = z.object({
  id: z.string().min(1),
  status: z.enum(["Pending", "In Progress", "Completed", "Done"]),
});
export const PATCH = handle(async (req: Request) => {
  const { staff } = await requireStaff(req);
  const input = statusInput.parse(await req.json());
  const { result: updated, bill } = await prisma.$transaction(async (tx) => {
    if (isParkingStaff(staff)) return updateParkingTask(tx, staff, input.id, input.status);
    if (!isVipStaff(staff)) throw new HttpError(403, "VIP access required");
    const task = await tx.workOrder.findFirst({
      where: { id: input.id, ...taskAssignedTo(staff.id), vipId: { not: null } }, include:{assignees:{select:{staffId:true}}},
    });
    if (!task) throw new HttpError(404, "VIP request not found");
    const target=input.status==="Done"?"Completed":input.status;
    const patch=await mobileDomainWrite(tx,"work-orders",staffModuleActor(staff),task,task.status===target?"edit":"transition",[],target);
    const result=await updateStaffTask(tx,staff.id,task.id,target,undefined,patch);
    return { result, bill: null };
  });
  return NextResponse.json({ id: updated.id, status: updated.status,
    ...(bill && { parkingBillId: bill.id, parkingAmount: bill.amount.toNumber() }),
    ...(updated.location === "Parking" && { parkingStatus: updated.status === "Completed" ? "Done" : updated.status }),
  });
});
