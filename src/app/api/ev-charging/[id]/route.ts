import { assertPageAction } from "@/lib/server/page-action-access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientIp, handle, HttpError, requireModuleSession } from "@/lib/server/session";
import { writeAccessLog } from "@/lib/server/access-log";
import { evChargingBillSchema } from "@/lib/server/ev-charging-schema";

export const dynamic = "force-dynamic";

export const GET = handle(async (_request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("billing");
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const bill = await prisma.evChargingBill.findUnique({ where: { id: params.id }, select: { id: true, chargingNo: true, resident: true, vehicleNo: true, chargerNo: true, startTime: true, endTime: true, energy: true, amount: true, paymentMethod: true, status: true } });
  if (!bill) throw new HttpError(404, "EV charging record not found");
  return NextResponse.json({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) });
});

export const PATCH = handle(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const session = await requireModuleSession("billing");
  assertPageAction(session, "ev-charging", "edit");
  if (!session.user.permissions?.includes("billing")) throw new HttpError(403, "You do not have permission to access this resource");
  const input = evChargingBillSchema.parse(await request.json());
  const bill = await prisma.evChargingBill.update({ where: { id: params.id }, data: {
    ...input, startTime: new Date(input.startTime), endTime: input.endTime ? new Date(input.endTime) : null,
  } });
  await writeAccessLog(session.user.name ?? "Unknown", `Updated EV charging bill ${bill.chargingNo}`, clientIp(request));
  return NextResponse.json({ ...bill, energy: Number(bill.energy), amount: Number(bill.amount) });
});
