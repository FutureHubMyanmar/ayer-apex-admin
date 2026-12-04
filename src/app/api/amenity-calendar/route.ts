import { NextResponse } from "next/server";
import { z } from "zod";
import { BOOKING_KINDS } from "@/lib/amenity-calendar";
import { appDayjs, appISOString } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { assertCan, getResource } from "@/lib/server/crud";
import { serializeBooking } from "@/lib/server/mobile-bookings";
import { handle, requireSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM");

export const GET = handle(async (request: Request) => {
  const session = await requireSession();
  for (const kind of BOOKING_KINDS) assertCan(getResource(`${kind.toLowerCase()}-bookings`), session, "read");
  const month = monthKey.parse(new URL(request.url).searchParams.get("month"));
  const start = appDayjs(`${month}-01`);
  const startAt = start.toDate();
  const endAt = start.add(1, "month").toDate();
  const bookings = await prisma.amenityBooking.findMany({
    where: { kind: { in: [...BOOKING_KINDS] }, startAt: { lt: endAt }, OR: [{ startAt: { gte: startAt } }, { endAt: { gt: startAt } }] },
    orderBy: [{ startAt: "asc" }, { id: "asc" }],
    select: {
      id: true, code: true, room: true, kind: true, startAt: true, endAt: true, guests: true, trainer: true, note: true, status: true,
      resident: { select: { name: true, unit: { select: { unitNumber: true } } } }, unit: { select: { unitNumber: true } },
    },
  });
  return NextResponse.json(bookings.map((booking) => ({
    ...serializeBooking(booking),
    kind: booking.kind,
    endAt: booking.endAt ? appISOString(booking.endAt) : null,
    trainer: booking.trainer,
    resident: booking.resident?.name ?? null,
    unit: booking.unit?.unitNumber ?? booking.resident?.unit?.unitNumber ?? null,
  })));
});
