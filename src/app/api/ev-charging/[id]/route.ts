import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async (_request: Request, { params }: { params: { id: string } }) => {
  const session = await requireSession();
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const bill = await prisma.evChargingBill.findUnique({ where: { id: params.id }, select: { id: true, chargingNo: true, resident: true, vehicleNo: true, chargerNo: true, startTime: true, endTime: true, energy: true, amount: true, paymentMethod: true, status: true } });
  if (!bill) throw new HttpError(404, "EV charging record not found");
  return NextResponse.json({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) });
});
