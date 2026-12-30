import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activeVisitorPassWhere } from "@/lib/visitor-dashboard";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireModuleSession } from "@/lib/server/session";
import { visitorLog, visitorLogOptions } from "@/lib/server/visitor-log";

export const dynamic = "force-dynamic";

// Pass dates are calendar dates in the registration UI, so a pass remains valid
// through the end of its valid-to day in Myanmar time.
export const GET = handle(async (req: Request) => {
  const session = await requireModuleSession("visitors");
  const params = new URL(req.url).searchParams;
  if (params.has("log")) {
    assertCan(getResource("visitors"), session, "read");
    assertCan(getResource("deliveries"), session, "read");
    const data = params.get("log") === "options" ? await visitorLogOptions() : await visitorLog(params);
    return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
  }
  assertCan(getResource("visitor-passes"), session, "read");
  const activePasses = await prisma.visitorPass.count({ where: activeVisitorPassWhere() });
  return NextResponse.json({ activePasses }, { headers: { "Cache-Control": "private, no-store" } });
});
