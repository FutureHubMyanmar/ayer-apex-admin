import type { Prisma } from "@prisma/client";
import { z } from "zod";

export const activeManagers: Prisma.UserWhereInput = {
  status: "Active",
  role: { is: { status: "Active", name: "Manager" } },
};

export const dueEmail = (now: Date) => ({
  where: { status: { in: ["PENDING", "RETRY", "PROCESSING"] }, nextAttemptAt: { lte: now } },
  orderBy: { nextAttemptAt: "asc" as const },
});

type Update = (args: {
  where: { attempts: number; status: string; nextAttemptAt?: { lte: Date } };
  data: Prisma.RequestEmailDeliveryUpdateManyMutationInput;
}) => Promise<{ count: number }>;

export async function deliverEmail<T>(
  job: { attempts: number; status: string },
  update: Update,
  load: () => Promise<{ email?: string; record: T | null }>,
  send: (email: string, record: T) => Promise<void>,
) {
  const { attempts } = job;
  // Lease one attempt so workers cannot both send the same notification.
  const claim = await update({
    where: { status: job.status, attempts, nextAttemptAt: { lte: new Date() } },
    data: { status: "PROCESSING", attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + 120000) },
  });
  if (!claim.count) return false;
  const where = { status: "PROCESSING", attempts: attempts + 1 };
  const { email, record } = await load();
  if (!email || !record || !z.string().email().safeParse(email).success) {
    await update({ where, data: { status: "SKIPPED" } });
    return true;
  }
  try {
    if (attempts >= 5) throw new Error("Attempt limit reached");
    await send(email, record);
  } catch (error) {
    // Configuration failures affect every recipient. Keep the job for the next worker startup.
    if (error instanceof Error && "code" in error && error.code === "EAUTH") {
      await update({ where, data: { status: "RETRY", attempts, nextAttemptAt: new Date() } });
      throw error;
    }
    const status = attempts + 1 >= 5 ? "FAILED" : "RETRY";
    console.error("[Email] SMTP delivery", status);
    await update({ where, data: { status, nextAttemptAt: new Date(Date.now() + 30000 * 2 ** attempts) } });
    return true;
  }
  await update({ where, data: { status: "SENT", sentAt: new Date() } });
  return true;
}
