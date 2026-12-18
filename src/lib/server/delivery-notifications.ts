import type { Tx } from "@/lib/server/resources/types";
import { nextCode } from "@/lib/server/codes";

type DeliveryNotificationInput = {
  id: string;
  code: string;
  company: string;
  item: string;
  gate: string;
  status: string;
  unitId?: string | null;
  unitNumber?: string | null;
  recipientName?: string | null;
};

const DELIVERY_STATUS_META: Record<
  string,
  { type: string; label: string; verb: string }
> = {
  Arrived: {
    type: "DELIVERY_ARRIVED",
    label: "Delivery Arrived",
    verb: "arrived at",
  },
  Delivered: {
    type: "DELIVERY_DELIVERED",
    label: "Delivery Delivered",
    verb: "was delivered to",
  },
  Returned: {
    type: "DELIVERY_RETURNED",
    label: "Delivery Returned",
    verb: "was marked as returned for",
  },
};

/**
 * Creates delivery status notifications (Arrived, Delivered, Returned) for:
 * - Active Security staff on mobile (in-app Notification + PushDelivery)
 * - Active Admin / Manager users on web (in-app Notification)
 */
export async function notifyDeliveryStatus(
  tx: Tx,
  delivery: DeliveryNotificationInput,
  actorName?: string | null,
) {
  const meta = DELIVERY_STATUS_META[delivery.status];
  if (!meta) return;

  let unitNumber = delivery.unitNumber?.trim() || null;
  if (!unitNumber && delivery.unitId) {
    const unit = await tx.unit.findUnique({
      where: { id: delivery.unitId },
      select: { unitNumber: true },
    });
    unitNumber = unit?.unitNumber?.trim() || null;
  }

  const unitPart = unitNumber ? `Unit ${unitNumber}` : "";
  const recipientPart = delivery.recipientName?.trim() || "";
  const target = [unitPart, recipientPart].filter(Boolean).join(" · ");
  const actorSuffix = actorName?.trim() ? ` (by ${actorName.trim()})` : "";

  const title = `${meta.label} (${delivery.code})`;
  const message =
    delivery.status === "Arrived"
      ? `${delivery.company} — ${delivery.item} arrived at ${delivery.gate}${target ? ` for ${target}` : ""}${actorSuffix}.`
      : `${delivery.company} — ${delivery.item} ${meta.verb} ${target || delivery.gate}${actorSuffix}.`;

  // Prevent double notifications if the same status update is submitted twice rapidly.
  const now = new Date();
  const recentDuplicate = await tx.notification.findFirst({
    where: {
      type: meta.type,
      title,
      message,
      createdAt: { gte: new Date(now.getTime() - 10_000) },
    },
    select: { id: true },
  });
  if (recentDuplicate) return;

  const [admins, securityStaff] = await Promise.all([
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
            name: { in: ["Security", "Security Guard"], mode: "insensitive" },
          },
        },
      },
      select: { id: true },
    }),
  ]);

  for (const admin of admins) {
    await tx.notification.create({
      data: {
        code: await nextCode(tx, "NOT"),
        userId: admin.id,
        type: meta.type,
        title,
        message,
        createdAt: now,
      },
    });
  }

  const pushData = {
    type: meta.type,
    deliveryId: delivery.id,
    deliveryCode: delivery.code,
    status: delivery.status,
    gate: delivery.gate,
  };

  for (const person of securityStaff) {
    await tx.notification.create({
      data: {
        code: await nextCode(tx, "NOT"),
        staffId: person.id,
        type: meta.type,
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
        data: pushData,
      },
    });
  }
}
