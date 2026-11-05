import type { Prisma } from "@prisma/client";
import { appDayjs } from "@/lib/date-time";

export const PAYMENT_CODE_PREFIX = "PAY-{YEAR}";

/**
 * Atomically increments the counter for `prefix` and returns a code such as
 * "INV-2024-001". `{YEAR}` inside the prefix is replaced with the current year.
 */
export async function nextCode(tx: Prisma.TransactionClient, prefix: string, pad = 3) {
  const key = prefix.replace("{YEAR}", appDayjs().format("YYYY"));
  const counter = await tx.counter.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return `${key}-${String(counter.value).padStart(pad, "0")}`;
}
