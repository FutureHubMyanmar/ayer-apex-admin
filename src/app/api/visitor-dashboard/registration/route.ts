import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { activeVisitorPassWhere, expiredVisitorPassWhere } from "@/lib/visitor-dashboard";
import { assertCan, getResource } from "@/lib/server/crud";
import { handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  const session = await requireModuleSession("visitors");
  assertCan(getResource("visitor-passes"), session, "read");
  const now = new Date();
  const [total, active, singleEntry, expired] = await Promise.all([
    prisma.visitorPass.count(),
    prisma.visitorPass.count({ where: activeVisitorPassWhere(now) }),
    prisma.visitorPass.count({ where: { type: "Single Entry" } }),
    prisma.visitorPass.count({ where: expiredVisitorPassWhere(now) }),
  ]);
  return NextResponse.json({ total, active, singleEntry, expired }, { headers: { "Cache-Control": "private, no-store" } });
});
