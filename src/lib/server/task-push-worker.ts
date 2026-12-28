import { employeeRoleWhere } from "@/lib/server/employee-role";
import { vipStaffTypes } from "./vip-visit";
import { randomUUID } from "node:crypto";
import type { PrismaClient, PushDelivery } from "@prisma/client";
import { sendPushToStaff } from "./push-notification";

export async function deliverNextTaskPush(db: PrismaClient, send = sendPushToStaff) {
  const lease = randomUUID();
  const jobs = await db.$queryRaw<PushDelivery[]>`
    WITH candidate AS (
      SELECT "id" FROM "PushDelivery"
      WHERE (("status" IN ('PENDING', 'RETRY') AND "nextAttemptAt" <= CURRENT_TIMESTAMP)
        OR ("status" = 'PROCESSING' AND "lockedAt" < CURRENT_TIMESTAMP - INTERVAL '2 minutes'))
      ORDER BY "createdAt" FOR UPDATE SKIP LOCKED LIMIT 1
    )
    UPDATE "PushDelivery" AS job SET "status" = 'PROCESSING', "lockedAt" = CURRENT_TIMESTAMP,
      "leaseToken" = ${lease}, "attempts" = "attempts" + 1
    FROM candidate WHERE job."id" = candidate."id" RETURNING job.*
  `;
  const job = jobs[0];
  if (!job) return false;
  // Recheck the recipient when a queued alert is retried after a staff change.
  const data = job.data as Record<string, string>;
  if (data?.technicianId && data.taskId) {
    const task = await db.workOrder.findFirst({
      where: {
        id: data.taskId,
        technicianId: data.technicianId,
        technician: { mobileStaff: { is: { id: job.staffId, status: "Active", mobilePassword: { not: null } } } },
      },
      select: { id: true },
    });
    if (!task) {
      await db.pushDelivery.updateMany({ where: { id: job.id, leaseToken: lease },
        data: { status: "FAILED", lockedAt: null, leaseToken: null } });
      return true;
    }
  } else if (data?.type?.startsWith("VIP_")) {
    const allowed = data.location === "Parking" ? ["Parking"] : vipStaffTypes;
    const recipient = await db.staff.findFirst({
      where: { id: job.staffId, status: "Active", ...employeeRoleWhere({ in: allowed, mode: "insensitive" }) }, select: { id: true },
    });
    if (!recipient) {
      await db.pushDelivery.updateMany({ where: { id: job.id, leaseToken: lease },
        data: { status: "FAILED", lockedAt: null, leaseToken: null } });
      return true;
    }
  }
  let delivered = false;
  if (job.attempts <= 5) {
    try { delivered = await send({ staffId: job.staffId, title: job.title, body: job.body, data: { ...job.data as Record<string, string>, deliveryId: job.id } }); }
    catch { /* Retry without logging sensitive data. */ }
  }
  await db.pushDelivery.updateMany({ where: { id: job.id, leaseToken: lease, status: "PROCESSING" }, data: delivered
    ? { status: "SENT", sentAt: new Date(), lockedAt: null, leaseToken: null }
    : { status: job.attempts >= 5 ? "FAILED" : "RETRY", nextAttemptAt: new Date(Date.now() + Math.min(1000 * 2 ** job.attempts, 60000)), lockedAt: null, leaseToken: null },
  });
  return true;
}

export function startTaskPushWorker(db: PrismaClient) {
  let pending = false;
  const timer = setInterval(async () => {
    if (pending) return;
    pending = true;
    try { for (let i = 0; i < 10; i++) if (!await deliverNextTaskPush(db)) break; }
    catch { console.error("[TaskPush] Queue unavailable"); }
    finally { pending = false; }
  }, 2000);
  timer.unref();
  return () => clearInterval(timer);
}
