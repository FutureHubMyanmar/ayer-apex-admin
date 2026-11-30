import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";
import { clientIp } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { z } from "zod";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const session = await requireSession();
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const bills = await prisma.evChargingBill.findMany({ orderBy: { startTime: "desc" } });
  return NextResponse.json({ records: bills.map((bill) => ({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) })) });
});

const createBillSchema = z.object({
  chargingNo: z.string().trim().min(1).max(100),
  resident: z.boolean(),
  vehicleNo: z.string().trim().min(1).max(100),
  chargerNo: z.string().trim().min(1).max(100),
  startTime: z.string().datetime({ offset: true }),
  endTime: z.string().datetime({ offset: true }).nullable(),
  energy: z.number().finite().min(0).max(99999999999.999).multipleOf(0.001),
  amount: z.number().finite().min(0).max(999999999999.99).multipleOf(0.01),
  paymentMethod: z.enum(["AYA Pay", "Cash", "Banking"]).default("AYA Pay"),
  status: z.enum(["Charging", "Completed", "Cancelled"]),
}).refine((bill) => !bill.endTime || new Date(bill.endTime) >= new Date(bill.startTime), {
  message: "End time must be after start time", path: ["endTime"],
});

export const POST = handle(async (request: Request) => {
  const session = await requireSession();
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const input = createBillSchema.parse(await request.json());
  const bill = await prisma.evChargingBill.create({ data: {
    ...input, startTime: new Date(input.startTime), endTime: input.endTime ? new Date(input.endTime) : null,
  } });
  await writeAccessLog(session.user.name ?? "Unknown", `Created EV charging bill ${bill.chargingNo}`, clientIp(request));
  return NextResponse.json({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) }, { status: 201 });
});
