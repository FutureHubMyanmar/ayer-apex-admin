import { appDayjs as dayjs, appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { getFormatCtx } from "@/lib/server/crud";
import { d, money as fmtMoney } from "@/lib/server/format";
import type { MobileResident } from "@/lib/server/mobile-auth";
import { formatBookingNotificationCopy } from "@/lib/server/mobile-bookings";
import { completedFollowUpForReview, extractDeclineReason, reworkReviewNotificationId } from "@/lib/server/service-workflow";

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
 * Announcements/Notices entered via a date-only picker are stored at midnight (00:00:00).
 * When posted on the same calendar day as createdAt, use createdAt so newly posted items
 * sort at the very top instead of behind earlier items from the same day.
 */
function effectivePublishedDate(date: Date, createdAt: Date): Date {
  const dVal = dayjs(date);
  const cVal = dayjs(createdAt);
  if (dVal.isSame(cVal, "day") && dVal.format("HH:mm:ss") === "00:00:00") {
    return createdAt;
  }
  return date;
}

/**
 * The resident's notification feed: active announcements and notices, plus updates on
 * their own payments, bookings and service requests from the last 30 days.
 */
export async function notificationsFor(r: MobileResident) {
  const since = dayjs().subtract(30, "day").toDate();
  const now = new Date();
  const [announcements, notices, payments, bookings, requests, invoices, maintenanceFees, utilityBills, ctx] = await Promise.all([
    prisma.announcement.findMany({ where: { status: "Active" }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 30 }),
    prisma.notice.findMany({ where: { status: "Active", OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 30 }),
    prisma.payment.findMany({ where: { residentId: r.id, updatedAt: { gte: since }, status: { in: ["Completed", "Failed"] }, note: { contains: "mobile app" } }, orderBy: { updatedAt: "desc" }, take: 20 }),
    prisma.amenityBooking.findMany({ where: { residentId: r.id, updatedAt: { gte: since }, status: { notIn: ["Pending"] } }, orderBy: { updatedAt: "desc" }, take: 20 }),
    r.unitId
      ? prisma.maintenanceRequest.findMany({
          where: {
            unitId: r.unitId,
            updatedAt: { gte: since },
            OR: [
              { approvedAt: { not: null }, status: { in: ["Pending", "In Progress", "Done", "Completed"] } },
              { status: { in: ["Cancelled", "Declined"] } },
            ],
          },
          include: { unit: { select: { unitNumber: true } }, workOrders: completedFollowUpForReview },
          orderBy: { updatedAt: "desc" },
          take: 30,
        })
      : Promise.resolve([]),
    prisma.invoice.findMany({
      where: {
        OR: [{ residentId: r.id }, ...(r.unitId ? [{ unitId: r.unitId }] : [])],
        createdAt: { gte: since },
        status: { not: "Cancelled" },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    r.unitId
      ? prisma.maintenanceFee.findMany({
          where: { unitId: r.unitId, createdAt: { gte: since }, status: { not: "Cancelled" } },
          orderBy: { createdAt: "desc" },
          take: 20,
        })
      : Promise.resolve([]),
    r.unitId
      ? prisma.utilityBill.findMany({
          where: { unitId: r.unitId, createdAt: { gte: since }, status: { not: "Cancelled" } },
          include: { type: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
          take: 20,
        })
      : Promise.resolve([]),
    getFormatCtx(),
  ]);

  const items: MobileNotification[] = [
    ...announcements.map((a) => ({
      id: `ann-${a.id}`,
      type: (a.priority === "High" ? "emergency" : "announcement") as MobileNotification["type"],
      title: a.title,
      message: a.content,
      date: appISOString(effectivePublishedDate(a.date, a.createdAt)),
    })),
    ...notices.filter((n) => noticeMatches(n.audience, r)).map((n) => ({
      id: `ntc-${n.id}`,
      type: "notice" as const,
      title: n.title,
      message: n.content ?? "",
      date: appISOString(effectivePublishedDate(n.date, n.createdAt)),
    })),
    ...payments.map((p) => ({
      id: `pay-${p.id}-${p.status}`,
      type: "payment" as const,
      title: p.status === "Completed" ? "Payment confirmed" : "Payment not accepted",
      message: p.status === "Completed" ? `Your payment ${p.code} has been confirmed. Thank you!` : `Your payment ${p.code} could not be confirmed. Please contact the office.`,
      date: appISOString(p.updatedAt),
    })),
    ...bookings.map((b) => {
      const copy = formatBookingNotificationCopy(b);
      return {
        id: `bk-${b.id}-${b.status}`,
        type: "booking" as const,
        title: copy.title,
        message: copy.message,
        date: appISOString(b.updatedAt),
      };
    }),
    ...invoices.map((inv) => ({
      id: `bill-invoice-${inv.id}`,
      type: "payment" as const,
      title: `New Invoice (${inv.code})`,
      message: `A new invoice ${inv.code} for ${fmtMoney(inv.amount, ctx)} is due on ${d(inv.dueDate)}.`,
      date: appISOString(inv.createdAt),
    })),
    ...maintenanceFees.map((mf) => ({
      id: `bill-maintenance-${mf.id}`,
      type: "payment" as const,
      title: `New Maintenance Fee (${mf.code})`,
      message: `Your maintenance fee ${mf.code} for ${mf.month} (${fmtMoney(mf.amount, ctx)}) is due on ${d(mf.dueDate)}.`,
      date: appISOString(mf.createdAt),
    })),
    ...utilityBills.map((ub) => {
      const typeName = ub.type?.name?.trim() ?? "";
      return {
        id: `bill-utility-${ub.id}`,
        type: "payment" as const,
        title: `New ${typeName ? `${typeName} ` : "Utility "}Bill (${ub.code})`,
        message: `Your ${typeName ? `${typeName.toLowerCase()} ` : "utility "}bill ${ub.code} for ${ub.month} (${fmtMoney(ub.amount, ctx)}) is due on ${d(ub.dueDate)}.`,
        date: appISOString(ub.createdAt),
      };
    }),
    ...requests.map((m) => {
      const rawUnit = m.unit?.unitNumber?.trim();
      const unitLabel = rawUnit
        ? (/^(unit|room)\b/i.test(rawUnit) ? rawUnit : `Unit #${rawUnit}`)
        : "";
      if (m.status === "Pending") {
        const category = m.category.trim().toLowerCase();
        const requestLabel = category ? `${category} request` : "service request";
        return {
          id: `req-${m.id}-Approved`,
          type: "request" as const,
          title: "Service request approved",
          message: `Management has approved your ${requestLabel}${unitLabel ? ` for ${unitLabel}` : ""}. We'll let you know when work begins.`,
          date: appISOString(m.approvedAt ?? m.updatedAt),
        };
      }
      if (m.status === "Done") {
        const followUp = m.workOrders[0];
        return {
          id: followUp ? reworkReviewNotificationId(followUp.id) : `req-${m.id}-Done`,
          type: "request" as const,
          title: followUp ? "Please check the rework" : unitLabel ? `Please check the work in ${unitLabel}` : "Please check the work",
          message: `Please review the work for ${m.code}. Select Complete if you're satisfied, or Request Rework if something still needs attention.`,
          date: appISOString(m.updatedAt),
        };
      }
      if (m.status === "Completed") {
        return {
          id: `req-${m.id}-Completed`,
          type: "request" as const,
          title: "Service request closed",
          message: `Thank you for confirming the work${unitLabel ? ` in ${unitLabel}` : ""}. Your service request ${m.code} is now closed.`,
          date: appISOString(m.updatedAt),
        };
      }
      if (m.status === "Declined") {
        const reason = extractDeclineReason(m.description);
        return {
          id: `req-${m.id}-Declined`,
          type: "request" as const,
          title: `Service request ${m.code} declined`,
          message: `Management could not approve your request.${reason ? ` ${reason}` : ""} Please contact reception if you have questions.`,
          date: appISOString(m.updatedAt),
        };
      }
      if (m.status === "Cancelled") {
        const typePart = m.category ? `${m.category.toLowerCase()} request` : "service request";
        return {
          id: `req-${m.id}-Cancelled`,
          type: "request" as const,
          title: "Cancellation confirmed",
          message: `You've cancelled your ${typePart} ${m.code}${unitLabel ? ` for ${unitLabel}` : ""}.`,
          date: appISOString(m.updatedAt),
        };
      }
      return {
        id: `req-${m.id}-${m.status}`,
        type: "request" as const,
        title: `${m.category} request in progress`,
        message: `Request ${m.code} is now ${m.status}.`,
        date: appISOString(m.updatedAt),
      };
    }),
  ];
  return items
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 60);
}
