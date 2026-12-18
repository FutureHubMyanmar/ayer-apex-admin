import { NextResponse } from "next/server";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";

export const dynamic = "force-dynamic";

const SLOT_MINUTES = 60;
const DATE_STRIP_DAYS = 14;
const DEFAULT_OPEN = 6 * 60;
const DEFAULT_CLOSE = 22 * 60;
// Must match the clash check in POST /api/mobile/bookings.
const INACTIVE_STATUSES = ["Cancelled", "Rejected"];

/** Parses "06:00", "6:00 AM", "10 PM" into minutes after midnight. */
function parseClock(raw: string): number | null {
  const m = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  const meridiem = m[3]?.toLowerCase().replace(/\./g, "");
  if (meridiem === "pm" && h < 12) h += 12;
  if (meridiem === "am" && h === 12) h = 0;
  if (h > 24 || min > 59) return null;
  return h * 60 + min;
}

/** Opening hours from the amenity's free-text schedule, e.g. "06:00 - 22:00". */
function openingHours(schedule: string | null): { open: number; close: number } {
  const parts = schedule?.split(/\s*(?:-|–|—|to)\s*/i) ?? [];
  const open = parts.length === 2 ? parseClock(parts[0]) : null;
  let close = parts.length === 2 ? parseClock(parts[1]) : null;
  if (open == null || close == null) return { open: DEFAULT_OPEN, close: DEFAULT_CLOSE };
  if (close <= open) close = 24 * 60; // e.g. "00:00 - 00:00" or closes at midnight
  return { open, close };
}

const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

const label12 = (minutes: number) => {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

type Booking = { startAt: Date; endAt: Date | null; status: string };

/** Free/occupied/past slots for one day (dayStart = midnight in app time zone). */
function daySlots(dayStart: ReturnType<typeof dayjs>, hours: { open: number; close: number }, bookings: Booking[], now: Date) {
  const slots: { start: string; end: string; label: string; status: "free" | "occupied" | "past"; bookingStatus?: string }[] = [];
  for (let s = hours.open; s + SLOT_MINUTES <= hours.close; s += SLOT_MINUTES) {
    const e = s + SLOT_MINUTES;
    const slotStart = dayStart.add(s, "minute").toDate();
    const slotEnd = dayStart.add(e, "minute").toDate();
    const clash = bookings.find(b => b.startAt < slotEnd && (b.endAt ?? dayjs(b.startAt).add(1, "hour").toDate()) > slotStart);
    slots.push({
      start: hhmm(s),
      end: hhmm(e),
      label: `${label12(s)} - ${label12(e)}`,
      status: clash ? "occupied" : slotStart < now ? "past" : "free",
      ...(clash ? { bookingStatus: clash.status } : {}),
    });
  }
  return slots;
}

/** Day-by-day and hour-by-hour availability of an amenity for the booking form. */
export const GET = handle(async (req: Request) => {
  await requireResident(req);
  const params = new URL(req.url).searchParams;
  const amenityId = params.get("amenityId")?.trim();
  if (!amenityId) throw new HttpError(400, "amenityId is required");
  const dateParam = params.get("date")?.trim();
  if (dateParam && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) throw new HttpError(400, "Use YYYY-MM-DD");

  const amenity = await prisma.amenity.findUnique({ where: { id: amenityId } });
  if (!amenity || amenity.status === "Closed") throw new HttpError(404, "This facility is not available");

  const now = new Date();
  const today = dayjs().startOf("day");
  const selected = dateParam ? dayjs(`${dateParam}T00:00`) : today;
  if (!selected.isValid()) throw new HttpError(400, "Invalid date");

  const hours = openingHours(amenity.schedule);
  const rangeStart = selected.isBefore(today) ? selected : today;
  const stripEnd = today.add(DATE_STRIP_DAYS, "day");
  const rangeEnd = selected.add(1, "day").isAfter(stripEnd) ? selected.add(1, "day") : stripEnd;

  const bookings = await prisma.amenityBooking.findMany({
    where: {
      room: amenity.title,
      status: { notIn: INACTIVE_STATUSES },
      startAt: { lt: rangeEnd.toDate() },
      OR: [{ endAt: { gt: rangeStart.toDate() } }, { endAt: null, startAt: { gte: rangeStart.subtract(1, "hour").toDate() } }],
    },
    select: { startAt: true, endAt: true, status: true },
    orderBy: { startAt: "asc" },
  });

  const dates = Array.from({ length: DATE_STRIP_DAYS }, (_, i) => {
    const day = today.add(i, "day");
    const slots = daySlots(day, hours, bookings, now);
    return {
      date: day.format("YYYY-MM-DD"),
      freeCount: slots.filter(s => s.status === "free").length,
      occupiedCount: slots.filter(s => s.status === "occupied").length,
      totalSlots: slots.length,
    };
  });

  const slots = daySlots(selected, hours, bookings, now);

  const dayStartDate = selected.toDate();
  const dayEndDate = selected.add(1, "day").toDate();
  const occupiedRanges = bookings
    .map(b => ({ ...b, endAt: b.endAt ?? dayjs(b.startAt).add(1, "hour").toDate() }))
    .filter(b => b.startAt < dayEndDate && b.endAt > dayStartDate)
    .map(b => {
      const startMin = Math.max(0, dayjs(b.startAt).diff(selected, "minute"));
      const endMin = Math.min(24 * 60, dayjs(b.endAt).diff(selected, "minute"));
      return {
        start: hhmm(startMin),
        end: hhmm(endMin),
        label: `${["Pending", "Requested"].includes(b.status) ? "Pending" : "Booked"} · ${label12(startMin)} - ${label12(endMin)}`,
        status: b.status,
      };
    });

  return NextResponse.json({
    amenityId: amenity.id,
    date: selected.format("YYYY-MM-DD"),
    open: hhmm(hours.open),
    close: hhmm(hours.close),
    slotMinutes: SLOT_MINUTES,
    dates,
    slots,
    occupiedRanges,
  });
});
