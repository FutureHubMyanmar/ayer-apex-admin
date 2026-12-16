import { isBbqFacility } from "@/lib/bbq-facility";
import { d, tm } from "@/lib/server/format";
import { appISOString } from "@/lib/date-time";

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
  return "EVENT";
}

export function serializeBooking(b: { id: string; code: string; kind: string; room: string | null; startAt: Date; endAt: Date | null; guests: number; note: string | null; status: string }) {
  return {
    id: b.id,
    code: b.code,
    facility: b.room ?? { GYM: "Gym", POOL: "Swimming Pool", MEETING: "Meeting Room", BBQ: "BBQ Area", EVENT: "Event Hall" }[b.kind] ?? b.kind,
    date: d(b.startAt),
    start: tm(b.startAt),
    end: b.endAt ? tm(b.endAt) : null,
    startAt: appISOString(b.startAt),
    guests: b.guests,
    note: b.note,
    status: b.status,
    upcoming: b.startAt > new Date() && !["Cancelled", "Rejected"].includes(b.status),
  };
}
