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
    const [rows, visits] = await Promise.all([
      prisma.maintenanceRequest.findMany({
        where: { status: "Pending", category: { not: "VIP-Visitor" }, ...serviceRequestScope(session) },
        select: { id: true, code: true, category: true, categories: true,
          unit: { select: { unitNumber: true } } },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 5000,
      }),
      prisma.vipVisitor.findMany({
        where: { ...serviceRequestScope(session), status: "Pending" },
        select: { id: true, code: true, host: true, registeredAt: true, unit: { select: { unitNumber: true } } },
        orderBy: { registeredAt: "desc" }, take: 5000,
      }),
    ]);
    return NextResponse.json([...visits.map(row => ({
      id: row.id, code: row.code, host: row.host, unit: row.unit?.unitNumber ?? "-", category: "VIP-Visitor",
      requestDateTime: formatAppTime(row.registeredAt, "YYYY-MM-DD HH:mm:ss"),
    })), ...rows.map(row => ({
      id: row.id, code: row.code, unit: row.unit?.unitNumber ?? "-",
      category: row.category === "VIP-Visitor" ? row.category : row.categories.join(", ") || row.category,
    }))], { headers });
  }
  const counts = await Promise.all(counters.map(async key =>
    [key, await pendingCount(getResource(key), session)] as const));
  return NextResponse.json(Object.fromEntries(counts), { headers });
});
