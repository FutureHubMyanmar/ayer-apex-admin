import { NextResponse } from "next/server";
import { requireResident, requireUnit } from "@/lib/server/mobile-auth";
import { handle } from "@/lib/server/session";
import { intercomStatus } from "@/lib/server/intercom-status";
import { getPilotIntercomStation } from "@/lib/server/intercom-station";
import { mobileIntercomEnabled, provisionIntercom } from "@/lib/server/mobile-intercom";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const unitId = requireUnit(resident);
  if (await mobileIntercomEnabled(resident.id, unitId)) {
    return NextResponse.json(
      { available: true, liveVideo: true, twoWayAudio: true, mode: "foreground" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const stationStatus = await getPilotIntercomStation(unitId);
  return NextResponse.json(
    { ...intercomStatus(), ...(stationStatus ? { stationStatus } : {}) },
    { headers: { "Cache-Control": "no-store" } },
  );
});

export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  return NextResponse.json(await provisionIntercom(resident.id, requireUnit(resident)), {
    headers: { "Cache-Control": "private, no-store", Vary: "Authorization" },
  });
});
