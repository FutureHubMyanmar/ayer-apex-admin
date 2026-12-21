import { NextResponse } from "next/server";
import { intercomStatus } from "@/lib/server/intercom-status";
import { threeCxStatus } from "@/lib/server/threecx-intercom";
import { handle, MANAGER_ROLES, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Staff readiness only; never returns device credentials or a stream URL. */
export const GET = handle(async () => {
  await requireSession(MANAGER_ROLES);
  const threeCx = {
    ...await threeCxStatus(),
    gate: process.env.INTERCOM_3CX_GATE_EXTENSION?.trim(),
    extension: process.env.INTERCOM_3CX_BROWSER_EXTENSION?.trim(),
  };
  return NextResponse.json({ ...intercomStatus(), threeCx }, { headers: { "Cache-Control": "no-store" } });
});
