import { vipStaffTypes } from "./vip-visit";
import type { Tx } from "@/lib/server/resources/types";
import { nextCode } from "@/lib/server/codes";

export type VipNotificationInput = {
  requestId: string;
  code: string;
  visitorName?: string | null;
  host?: string | null;
  plateNumber?: string | null;
  location?: string | null;
  status: string;
  capturedAt?: Date | null;
  taskId?: string;
  taskCode?: string;
  actorStaffId?: string;
  assignedIds?: string[];
};

const VIP_STATUS_META: Record<
  string,
  { type: string; label: string; verb: string }
> = {
  Pending: {
    type: "VIP_ARRIVAL",
    label: "New VIP Visitor",
    verb: "arrived",
  },
  Arrived: {
    type: "VIP_ARRIVAL",
    label: "New VIP Visitor",
    verb: "arrived",
  },
  "In Progress": {
    type: "VIP_IN_PROGRESS",
    label: "VIP Visitor In Progress",
    verb: "is being attended to",
  },
  "Picked Up": {
    type: "VIP_IN_PROGRESS",
    label: "VIP Visitor Picked Up",
    verb: "was picked up",
  },
  Completed: {
    type: "VIP_COMPLETED",
    label: "VIP Visitor Completed",
    verb: "visit completed",
  },
  Done: {
    type: "VIP_COMPLETED",
    label: "VIP Visitor Completed",
    verb: "visit completed",
  },
  Cancelled: {
    type: "VIP_CANCELLED",
    label: "VIP Visitor Cancelled",
    verb: "visit was cancelled",
  },
};

/**
 * Creates deduplicated VIP visitor notifications for:
 * - Active Admin / Super Admin / Manager users on Web (in-app Notification)
 * - Active Security / Manager staff on Mobile (in-app Notification + PushDelivery)
 */
export async function notifyVipStatus(
  tx: Tx,
  vip: VipNotificationInput,
  actorName?: string | null,
) {
  const meta = VIP_STATUS_META[vip.status];
  if (!meta) return;

  const visitor = vip.visitorName?.trim() || "VIP Visitor";
  const plate = vip.plateNumber?.trim() || "";
  const host = vip.host?.trim() || "";
  const location = vip.location?.trim() || "";
  const actorSuffix = actorName?.trim() ? ` (by ${actorName.trim()})` : "";

  const title = `${meta.label} (${vip.code})`;
  const details = [
    visitor,
    plate ? `Car ${plate}` : "",
    host,
    location,
  ]
    .filter(Boolean)
    .join(" · ");
  const message = `${details} — ${meta.verb}${actorSuffix}.`;

  const now = new Date();
  const recentDuplicate = await tx.notification.findFirst({
    where: {
      type: meta.type,
      vipId: vip.requestId,
      title,
      message,
      createdAt: { gte: new Date(now.getTime() - 10_000) },
    },
    select: { id: true },
  });
  if (recentDuplicate) return;

  const [admins, staff] = await Promise.all([
    tx.user.findMany({
      where: {
        status: "Active",
        role: {
          is: {
            status: "Active",
            name: { in: ["Super Admin", "Admin", "Manager"] },
          },
        },
      },
      select: { id: true },
    }),
    tx.staff.findMany({
      where: {
        status: "Active",
        staffType: {
          is: {
            status: "Active",
            name: { in: vipStaffTypes, mode: "insensitive" },
          },
        },
      },
      select: { id: true, userId: true },
      orderBy: { id: "asc" },
    }),
  ]);

  for (const admin of admins) {
    await tx.notification.create({
      data: {
        code: await nextCode(tx, "NOT"),
        userId: admin.id,
        vipId: vip.requestId,
        type: meta.type,
        title,
        message,
        createdAt: now,
      },
    });
  }

  const pushData = {
    type: meta.type,
    ...(vip.taskId ? { taskId: vip.taskId, taskCode: vip.taskCode ?? "" } : {}),
    requestId: vip.requestId,
    requestCode: vip.code,
    visitorName: visitor,
    host,
    plateNumber: plate,
    location: location || "Condo",
    status: vip.status,
    ...(vip.capturedAt ? { capturedAt: vip.capturedAt.toISOString() } : {}),
  };

  for (const person of staff) {
    const completedTask = vip.taskId && vip.status === "Completed";
    if (completedTask && person.id === vip.actorStaffId) continue;
    const type = completedTask && vip.assignedIds?.includes(person.id) ? "VIP_TASK_COMPLETED" : meta.type;
    await tx.notification.create({
      data: {
        code: await nextCode(tx, "NOT"),
        staffId: person.id,
        vipId: vip.requestId,
        type,
        title,
        message,
        createdAt: now,
      },
    });
    await tx.pushDelivery.create({
      data: {
        staffId: person.id,
        title,
        body: message,
        data: { ...pushData, type },
      },
    });
  }
}
