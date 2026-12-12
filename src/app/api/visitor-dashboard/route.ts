import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activeVisitorPassWhere } from "@/lib/visitor-dashboard";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

// Pass dates are calendar dates in the registration UI, so a pass remains valid
// through the end of its valid-to day in Myanmar time.
export const GET = handle(async () => {
  const session = await requireSession();
  assertCan(getResource("visitor-passes"), session, "read");
  const activePasses = await prisma.visitorPass.count({ where: activeVisitorPassWhere() });
  return NextResponse.json({ activePasses }, { headers: { "Cache-Control": "private, no-store" } });
});
