import type { Prisma } from "@prisma/client";

/** Count passes within their saved validity window. */
export function activeVisitorPassWhere(now: Date = new Date()): Prisma.VisitorPassWhereInput {
  return {
    status: "Active",
    validFrom: { lte: now },
    validTo: { gt: now },
  };
}

/** Match the registration list's expiry at the stored end time. */
export function expiredVisitorPassWhere(now: Date = new Date()): Prisma.VisitorPassWhereInput {
  return {
    OR: [
      { status: "Expired" },
      { status: "Active", validTo: { lte: now } },
    ],
  };
}
