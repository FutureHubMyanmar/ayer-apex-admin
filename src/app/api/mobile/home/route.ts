import { NextResponse } from "next/server";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { profileOf, requireResident } from "@/lib/server/mobile-auth";
import { unitBills } from "@/lib/server/mobile-bills";

export const dynamic = "force-dynamic";

/** Everything the home screen shows: greeting, latest announcement and a few counts. */
export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const unitId = resident.unitId;
  const today = dayjs().startOf("day").toDate();
  const [announcement, bills, invites, bookings, requests] = await Promise.all([
    prisma.announcement.findFirst({ where: { status: "Active" }, orderBy: [{ date: "desc" }] }),
    unitId ? unitBills(unitId) : null,
    unitId ? prisma.visitorPass.count({ where: {
      hostUnitId: unitId, status: "Active", validTo: { gte: today },
      OR: [
        { mobileInviteApproval: null },
        { mobileInviteApproval: { status: "Approved" } },
      ],
    } }) : 0,
    prisma.amenityBooking.count({ where: { residentId: resident.id, startAt: { gte: new Date() }, status: { notIn: ["Cancelled", "Rejected"] } } }),
    unitId ? prisma.maintenanceRequest.count({ where: { unitId, status: { in: ["Pending", "Open", "In Progress", "Rework Requested"] } } }) : 0,
  ]);
  return NextResponse.json({
    resident: profileOf(resident),
    announcement: announcement ? { title: announcement.title, content: announcement.content } : null,
    totalDueText: bills?.totalDueText ?? null,
    unpaidBills: bills?.bills.filter((b) => b.status !== "Paid").length ?? 0,
    upcomingInvites: invites,
    upcomingBookings: bookings,
    openRequests: requests,
  });
});
