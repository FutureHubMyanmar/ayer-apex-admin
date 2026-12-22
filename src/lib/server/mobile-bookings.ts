import { isBbqFacility } from "@/lib/bbq-facility";
import { d, tm } from "@/lib/server/format";
import { appDayjs as dayjs, appISOString } from "@/lib/date-time";

export function bookingStatusNotificationId(bookingId: string, status: string) {
  return `bk-${bookingId}-${status}`;
}

/**
 * Amenity bookings are grouped by kind on the admin side (Gym / Pool / Meeting / BBQ / Event
 * pages). A mobile booking picks its kind from the amenity's name and stores the amenity
 * name in `room`, so the office sees which facility was booked.
 */
export function bookingKind(amenityTitle: string, icon?: string | null) {
  if (isBbqFacility(amenityTitle, icon)) return "BBQ";
  const t = amenityTitle.toLowerCase();
  if (t.includes("gym") || t.includes("fitness")) return "GYM";
  if (t.includes("pool") || t.includes("swim")) return "POOL";
  if (t.includes("meeting") || t.includes("function") || t.includes("conference")) return "MEETING";
  switch (icon?.toLowerCase()) {
    case "gym": return "GYM";
    case "pool": return "POOL";
    case "meeting": return "MEETING";
  }
  return "EVENT";
}

export function serializeBooking(b: { id: string; code: string; kind: string; room: string | null; startAt: Date; endAt: Date | null; guests: number; trainer?: boolean; note: string | null; status: string }) {
  return {
    id: b.id,
    code: b.code,
    facility: b.room ?? { GYM: "Gym", POOL: "Swimming Pool", MEETING: "Meeting Room", BBQ: "BBQ Area", EVENT: "Event Hall" }[b.kind] ?? b.kind,
    date: d(b.startAt),
    start: tm(b.startAt),
    end: b.endAt ? tm(b.endAt) : null,
    startAt: appISOString(b.startAt),
    guests: b.guests,
    trainer: b.trainer ?? false,
    note: b.note,
    status: b.status,
    upcoming: b.startAt > new Date() && !["Cancelled", "Rejected", "Unavailable"].includes(b.status),
  };
}

export function formatBookingNotificationCopy(b: {
  id: string;
  code: string;
  kind: string;
  room: string | null;
  startAt: Date;
  endAt: Date | null;
  guests: number;
  note: string | null;
  status: string;
}) {
  const facilityLower = serializeBooking(b).facility.toLowerCase();
  const dateStr = dayjs(b.startAt).format("D MMM YYYY");
  const timeRange = b.endAt
    ? `from ${dayjs(b.startAt).format("h:mm A")} to ${dayjs(b.endAt).format("h:mm A")}`
    : `at ${dayjs(b.startAt).format("h:mm A")}`;
  if (["Confirmed", "Approved"].includes(b.status)) {
    return {
      title: `Your ${facilityLower} booking is confirmed`,
      message: `We've reserved the ${facilityLower} for you on ${dateStr} ${timeRange}. Your booking reference is ${b.code}.`,
    };
  }
  if (["Rejected", "Unavailable", "Cancelled"].includes(b.status)) {
    return {
      title: "Please choose another booking time",
      message: `The ${facilityLower} is unavailable on ${dateStr} ${timeRange}. Please choose another time in Sky Haven.`,
    };
  }
  return {
    title: `Booking ${b.status.toLowerCase()}`,
    message: `${serializeBooking(b).facility} on ${dateStr} ${timeRange} is ${b.status.toLowerCase()}.`,
  };
}
