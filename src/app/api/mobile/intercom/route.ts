import { NextResponse } from "next/server";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { handle } from "@/lib/server/session";
import { intercomStatus } from "@/lib/server/intercom-status";

export const dynamic = "force-dynamic";

/** Readiness only: this route does not start a call or expose a device stream. */
export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  requireUnit(resident);
  return NextResponse.json(intercomStatus(), { headers: { "Cache-Control": "no-store" } });
});
