import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getResource, pendingCount } from "@/lib/server/crud";
import { handle, requireSession } from "@/lib/server/session";
import { canReadServices, serviceRequestScope } from "@/lib/service-permissions";
import { formatAppTime } from "@/lib/date-time";

export const dynamic = "force-dynamic";

const counters = ["payments", "complaints", "visitor-approvals", "move-requests",
  "gym-bookings", "pool-bookings", "meeting-bookings", "bbq-bookings", "event-bookings"];

export const GET = handle(async (req: Request) => {
  const session = await requireSession();
  const headers = { "Cache-Control": "private, no-store" };
  if (new URL(req.url).searchParams.has("requests")) {
    if (!canReadServices(session)) return NextResponse.json([], { headers });
    // The bell needs only identifiers and the fields used in new-request alerts.
    const rows = await prisma.maintenanceRequest.findMany({
      where: { status: "Pending", ...serviceRequestScope(session) },
      select: { id: true, code: true, category: true, categories: true, date: true,
        unit: { select: { unitNumber: true } }, vipVisitor: { select: { host: true, registeredAt: true } } },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 5000,
    });
    return NextResponse.json(rows.map(row => ({
      id: row.id, code: row.code, host: row.vipVisitor?.host, unit: row.unit?.unitNumber ?? "-",
      category: row.category === "VIP-Visitor" ? row.category : row.categories.join(", ") || row.category,
      requestDateTime: row.vipVisitor && formatAppTime(row.vipVisitor.registeredAt, "YYYY-MM-DD HH:mm:ss"),
    })), { headers });
  }
  const counts = await Promise.all(counters.map(async key =>
    [key, await pendingCount(getResource(key), session)] as const));
  return NextResponse.json(Object.fromEntries(counts), { headers });
});
