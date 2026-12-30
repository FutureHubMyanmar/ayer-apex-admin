import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { demoSessionResult, requireDemoPayments } from "@/lib/server/demo-payments";

export const dynamic = "force-dynamic";
export const GET = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  requireDemoPayments();
  const resident = await requireResident(req);
  const session = await prisma.demoPaymentSession.findFirst({ where: { id: params.id, residentId: resident.id, unitId: requireUnit(resident) } });
  if (!session) throw new HttpError(404, "Checkout not found");
  return NextResponse.json(await demoSessionResult(session), { headers: { "Cache-Control": "no-store" } });
});
