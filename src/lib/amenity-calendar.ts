import { appDayjs } from "@/lib/date-time";

export const BOOKING_KINDS = ["GYM", "POOL", "MEETING", "BBQ", "EVENT"] as const;

export function isAmenityBookingResource(resource: string) {
  return BOOKING_KINDS.some(kind => resource === `${kind.toLowerCase()}-bookings`);
}

export type CalendarBooking = {
  id: string;
  code: string;
  facility: string;
  kind: (typeof BOOKING_KINDS)[number];
  startAt: string;
  endAt: string | null;
  resident: string | null;
  unit: string | null;
  tower: string | null;
  guests: number;
  trainer: boolean;
  note: string | null;
  status: string;
};

export function bookingDays(booking: Pick<CalendarBooking, "startAt" | "endAt">, month: string) {
  const firstDay = appDayjs(`${month}-01`);
  const monthEnd = firstDay.add(1, "month");
  const starts = appDayjs(booking.startAt);
  const ends = booking.endAt ? appDayjs(booking.endAt) : starts;
  const finalDay = ends.isAfter(starts) ? ends.subtract(1, "millisecond").startOf("day") : starts.startOf("day");
  const dates: string[] = [];
  for (let day = starts.isBefore(firstDay) ? firstDay : starts.startOf("day"); day.isBefore(monthEnd) && !day.isAfter(finalDay); day = day.add(1, "day")) {
    dates.push(day.format("YYYY-MM-DD"));
  }
  return dates;
}
