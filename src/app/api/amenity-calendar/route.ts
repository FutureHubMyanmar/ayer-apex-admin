import { NextResponse } from "next/server";
import { z } from "zod";
import { BOOKING_KINDS } from "@/lib/amenity-calendar";
import { bookingStatusLabel } from "@/lib/amenity-booking-status";
import { appDayjs, appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { serializeBooking } from "@/lib/server/mobile-bookings";
import { handle, requireModuleSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM");

export const GET = handle(async (request: Request) => {
  const session = await requireModuleSession("amenities");
  for (const kind of BOOKING_KINDS) assertCan(getResource(`${kind.toLowerCase()}-bookings`), session, "read");
  const params = new URL(request.url).searchParams;
  const month = monthKey.parse(params.get("month"));
  const lastMonth = monthKey.parse(params.get("through") ?? month);
  const start = appDayjs(`${month}-01`);
  const end = appDayjs(`${lastMonth}-01`).add(1, "month");
  if (!end.isAfter(start) || end.diff(start, "month") > 13) {
    return NextResponse.json({ error: "Invalid booking period" }, { status: 400 });
  }
  const startAt = start.toDate();
  const endAt = end.toDate();
  const unit = { select: { unitNumber: true, building: { select: { name: true } } } };
  const bookings = await prisma.amenityBooking.findMany({
    where: {
      kind: { in: [...BOOKING_KINDS] },
      startAt: { lt: endAt },
      OR: [{ startAt: { gte: startAt } }, { endAt: { gt: startAt } }],
    },
    orderBy: [{ startAt: "asc" }, { id: "asc" }],
    select: {
      id: true, code: true, room: true, kind: true, startAt: true, endAt: true, guests: true, trainer: true, note: true, status: true,
      resident: { select: { name: true, unit } }, unit,
    },
  });
  return NextResponse.json(bookings.map((booking) => ({
    ...serializeBooking(booking),
    status: bookingStatusLabel(booking.status),
    kind: booking.kind,
    endAt: booking.endAt ? appISOString(booking.endAt) : null,
    trainer: booking.trainer,
    resident: booking.resident?.name ?? null,
    tower: (booking.resident?.unit ?? booking.unit)?.building?.name ?? null,
    unit: booking.unit?.unitNumber ?? booking.resident?.unit?.unitNumber ?? null,
  })));
});
