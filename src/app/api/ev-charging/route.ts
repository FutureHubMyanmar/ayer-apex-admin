import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const session = await requireSession();
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const bills = await prisma.evChargingBill.findMany({ orderBy: { startTime: "desc" } });
  return NextResponse.json({ records: bills.map((bill) => ({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) })) });
});
