import {mobileModuleWhere} from "@/lib/server/native-modules";
import { residentModuleRows } from "@/lib/server/native-modules";
import { NextResponse } from "next/server";
import { appDayjs as dayjs, appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/server/session";
import { profileOf, requireResident } from "@/lib/server/mobile-auth";
import { unitBills } from "@/lib/server/mobile-bills";

export const dynamic = "force-dynamic";

/** Everything the home screen shows: greeting, active announcements and a few counts. */
export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const unitId = resident.unitId;
  const today = dayjs().startOf("day").toDate();
  const [announcements, bills, invites, bookings, requests] = await Promise.all([
    prisma.announcement.findMany({ where: { status: "Active" }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    unitId ? unitBills(unitId,resident) : null,
    unitId ? prisma.visitorPass.count({ where: { hostUnitId: unitId, status: "Active", validTo: { gte: today } } }) : 0,
    prisma.amenityBooking.count({ where: { residentId: resident.id, startAt: { gte: new Date() }, status: { notIn: ["Cancelled", "Rejected"] } } }),
    unitId ? prisma.maintenanceRequest.count({ where: { id:await mobileModuleWhere("maintenance-requests",resident,prisma,[]),unitId, status: { in: ["Pending", "Open", "In Progress", "Rework Requested"] } } }) : 0,
  ]);
  const announcementItems = (await residentModuleRows("announcements",resident,announcements,["title","content","date"])).map((a) => ({
    id: a.id,
    title: a.title,
    content: a.content,
    date: appISOString(a.date),
  }));
  const latest = announcementItems[0] ?? null;
  return NextResponse.json({
    resident: await profileOf(resident),
    announcement: latest ? { title: latest.title, content: latest.content } : null,
    announcements: announcementItems,
    totalDueText: bills?.totalDueText ?? null,
    unpaidBills: bills?.bills.filter((b) => b.status !== "Paid").length ?? 0,
    upcomingInvites: invites,
    upcomingBookings: bookings,
    openRequests: requests,
  });
});
