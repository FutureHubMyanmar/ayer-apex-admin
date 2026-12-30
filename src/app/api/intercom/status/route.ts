import { NextResponse } from "next/server";
import { intercomStatus } from "@/lib/server/intercom-status";
import { handle, MANAGER_ROLES, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Staff readiness only; never returns device credentials or a stream URL. */
export const GET = handle(async () => {
  await requireModuleSession("communication", MANAGER_ROLES);
  return NextResponse.json(intercomStatus(), { headers: { "Cache-Control": "no-store" } });
});
