import { NextResponse } from "next/server";
import { handle } from "@/lib/server/session";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { unitBills } from "@/lib/server/mobile-bills";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  return NextResponse.json(await unitBills(requireUnit(resident)));
});
