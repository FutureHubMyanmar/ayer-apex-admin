import { nextCode } from "./codes";
import type { Tx } from "./resources/types";
import { HttpError } from "./session";
import { taskAssignedTo } from "./service-workflow";
import { isVipParkingImage } from "./vip-recognition";

type ParkingStaff = {
  id: string;
  name: string;
  status: string;
  staffType: { name: string; status: string } | null;
};

export function isParkingStaff(staff: ParkingStaff) {
  return staff.status === "Active" && staff.staffType?.status === "Active" &&
    staff.staffType.name.trim().toLowerCase() === "parking";
}

// The old mobile URL and response keys stay stable. Parking has its own lifecycle.
export async function updateParkingTask(tx: Tx, staff: ParkingStaff, id: string, status: string) {
  if (!isParkingStaff(staff)) throw new HttpError(403, "Parking staff required");
  if (!["Pending", "Done", "Completed"].includes(status)) throw new HttpError(400, "Parking tasks use Pending or Done");
  await tx.$queryRaw`SELECT id FROM "WorkOrder" WHERE id = ${id} AND "parkingId" IS NOT NULL FOR UPDATE`;
  const task = await tx.workOrder.findFirst({
    where: { id, parkingId: { not: null }, ...taskAssignedTo(staff.id) },
    include: {
      parking: { select: { id: true, code: true, plateNumber: true, path: true, arrivedAt: true } },
      parkingBill: true, assignees: { select: { staffId: true } },
    },
  });
  if (!task?.parking) throw new HttpError(404, "Parking task not found");
  const arrival = task.parking;
  // Repeated taps and concurrent submissions return the original receipt.
  if (task.status === "Completed") return { result: task, bill: task.parkingBill };
  if (task.status !== "Pending") throw new HttpError(409, "This parking task is closed");
  if (status === "Pending") return { result: task, bill: null };
  const vehicles = arrival.plateNumber ? await tx.vehicle.findMany({
    where: { plateNumber: { equals: arrival.plateNumber, mode: "insensitive" } },
    select: { id: true, slotId: true }, take: 2,
  }) : [];
  const vehicle = vehicles.length === 1 ? vehicles[0] : undefined;
  const bill = task.parkingBill ?? await tx.parkingFee.create({ data: {
    code: await nextCode(tx, "PKB-{YEAR}"), workOrderId: id, type: "Parking Task",
    amount: isVipParkingImage(arrival.path) ? 0 : 2000, status: "Paid",
    plateNumber: arrival.plateNumber || null, recordedBy: staff.name, arrivedAt: arrival.arrivedAt,
    vehicleId: vehicle?.id, slotId: vehicle?.slotId,
  } });
  const result = await tx.workOrder.update({ where: { id }, data: { status: "Completed" } });
  const assigned = task.assignees.map(a => a.staffId);
  if (task.staffId) assigned.push(task.staffId);
  const peers = await tx.staff.findMany({
    where: { id: { in: assigned, not: staff.id }, status: "Active",
      staffType: { is: { name: { equals: "Parking", mode: "insensitive" }, status: "Active" } } },
    select: { id: true }, orderBy: { id: "asc" },
  });
  const title = "Parking · Done";
  const message = [arrival.plateNumber, bill.code, staff.name].filter(Boolean).join(" · ");
  for (const peer of peers) {
    await tx.notification.create({ data: {
      code: await nextCode(tx, "NOT"), parkingId: arrival.id, staffId: peer.id,
      type: "VIP_TASK_COMPLETED", title, message,
    } });
    await tx.pushDelivery.create({ data: {
      staffId: peer.id, title, body: message, data: {
        type: "VIP_TASK_COMPLETED", taskId: id, taskCode: task.code, location: "Parking",
        requestId: arrival.id, requestCode: arrival.code, status: result.status,
        parkingStatus: "Done", parkingBillId: bill.id, parkingAmount: bill.amount.toString(),
        plateNumber: arrival.plateNumber, host: "LPR", capturedAt: arrival.arrivedAt.toISOString(),
      },
    } });
  }
  return { result, bill };
}
