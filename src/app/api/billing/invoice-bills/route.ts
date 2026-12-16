import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, requireSession, HttpError } from "@/lib/server/session";
import { currentBills } from "@/lib/server/invoice-bills";

export const dynamic = "force-dynamic";

export const GET = handle(async (request: Request) => {
  await requireSession();
  const unitId = new URL(request.url).searchParams.get("unitId");
  if (!unitId) throw new HttpError(400, "Select a unit");
  const residents = await prisma.resident.findMany({
    where: { unitId, status: "Active" }, orderBy: { createdAt: "asc" },
    select: { id: true, name: true },
  });
  return NextResponse.json({ residents, ...await currentBills(prisma, unitId) });
});
