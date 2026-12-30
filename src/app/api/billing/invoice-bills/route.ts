import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, requireModuleSession, HttpError } from "@/lib/server/session";
import { currentBills } from "@/lib/server/invoice-bills";
import { appDayjs } from "@/lib/date-time";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  await requireModuleSession("billing");
  const params = new URL(request.url).searchParams;
  const unitId = params.get("unitId");
  const month = params.get("month");
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new HttpError(400, "Invalid month");
  const issue = month ? appDayjs(month + "-01") : appDayjs();
  if (!unitId) throw new HttpError(400, "Select a unit");
  const residents = await prisma.resident.findMany({
    where: { unitId, status: "Active" }, orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });
  return NextResponse.json({ residents, ...await currentBills(prisma, unitId, appDayjs(), issue, params.get("invoiceId") || undefined) },
    { headers: { "Cache-Control": "private, no-store" } });
});
