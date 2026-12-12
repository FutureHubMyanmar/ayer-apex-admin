import type { Prisma } from "@prisma/client";
import { appDayjs } from "@/lib/date-time";

/** Registration and mobile invitations use Myanmar calendar dates for passes. */
export function activeVisitorPassWhere(now: Date = new Date()): Prisma.VisitorPassWhereInput {
  const today = appDayjs(now).startOf("day");
  return {
    status: "Active",
    validFrom: { lt: today.add(1, "day").toDate() },
    validTo: { gte: today.toDate() },
  };
}

/** Match the registration list's calendar-based expired status. */
export function expiredVisitorPassWhere(now: Date = new Date()): Prisma.VisitorPassWhereInput {
  return {
    OR: [
      { status: "Expired" },
      { status: "Active", validTo: { lt: appDayjs(now).startOf("day").toDate() } },
    ],
  };
}
