import { appDayjs as dayjs, appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import type { MobileResident } from "@/lib/server/mobile-auth";
import { serializeBooking } from "@/lib/server/mobile-bookings";

export type MobileNotification = {
  id: string;
  type: "emergency" | "announcement" | "notice" | "payment" | "booking" | "request";
  title: string;
  message: string;
  date: string;
};

/** Notices are shown when addressed to everyone, to the resident's type (Owners/Tenants) or their building. */
function noticeMatches(audience: string, r: MobileResident) {
  if (audience === "All Residents") return true;
  if (audience === "Owners") return r.residentType?.name === "Owner";
  if (audience === "Tenants") return r.residentType?.name === "Tenant";
  if (audience.startsWith("Building")) return !!r.unit?.building && [r.unit.building.name, r.unit.building.code].some((n) => n && audience.endsWith(n.replace(/^Building\s*/i, "")));
  return false;
}

/**
 * The resident's notification feed: active announcements and notices, plus updates on
 * their own payments, bookings and service requests from the last 30 days.
 */
export async function notificationsFor(r: MobileResident) {
  const since = dayjs().subtract(30, "day").toDate();
  const now = new Date();
  const [announcements, notices, payments, bookings, requests] = await Promise.all([
    prisma.announcement.findMany({ where: { status: "Active" }, orderBy: { date: "desc" }, take: 30 }),
    prisma.notice.findMany({ where: { status: "Active", OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] }, orderBy: { date: "desc" }, take: 30 }),
    prisma.payment.findMany({ where: { residentId: r.id, updatedAt: { gte: since }, status: { in: ["Completed", "Failed"] }, note: { contains: "mobile app" } }, take: 20 }),
    prisma.amenityBooking.findMany({ where: { residentId: r.id, updatedAt: { gte: since }, status: { notIn: ["Pending"] } }, take: 20 }),
    r.unitId
      ? prisma.maintenanceRequest.findMany({ where: { unitId: r.unitId, updatedAt: { gte: since }, approvedAt: { not: null }, status: { in: ["Pending", "In Progress", "Completed"] } }, take: 20 })
      : Promise.resolve([]),
  ]);

  const items: MobileNotification[] = [
    ...announcements.map((a) => ({
      id: `ann-${a.id}`,
      type: (a.priority === "High" ? "emergency" : "announcement") as MobileNotification["type"],
      title: a.title,
      message: a.content,
      date: appISOString(a.date),
    })),
    ...notices.filter((n) => noticeMatches(n.audience, r)).map((n) => ({ id: `ntc-${n.id}`, type: "notice" as const, title: n.title, message: n.content ?? "", date: appISOString(n.date) })),
    ...payments.map((p) => ({
      id: `pay-${p.id}-${p.status}`,
      type: "payment" as const,
      title: p.status === "Completed" ? "Payment confirmed" : "Payment not accepted",
      message: p.status === "Completed" ? `Your payment ${p.code} has been confirmed. Thank you!` : `Your payment ${p.code} could not be confirmed. Please contact the office.`,
      date: appISOString(p.updatedAt),
    })),
    ...bookings.map((b) => ({
      id: `bk-${b.id}-${b.status}`,
      type: "booking" as const,
      title: `Booking ${b.status.toLowerCase()}`,
      message: `${serializeBooking(b).facility} on ${dayjs(b.startAt).format("D MMM, h:mm A")} is ${b.status.toLowerCase()}.`,
      date: appISOString(b.updatedAt),
    })),
    ...requests.map((m) => ({
      id: `req-${m.id}-${m.status}`,
      type: "request" as const,
      title: `${m.category} request ${m.status === "Completed" ? "completed" : m.status === "In Progress" ? "in progress" : "approved"}`,
      message: `Request ${m.code} is now ${m.status}.`,
      date: appISOString(m.updatedAt),
    })),
  ];
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60);
}
