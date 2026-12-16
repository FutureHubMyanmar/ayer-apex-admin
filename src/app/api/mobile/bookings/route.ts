import { NextResponse } from "next/server";
import { z } from "zod";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";
import { queueBookingEmails } from "@/lib/server/booking-email";
import { bookingKind, serializeBooking } from "@/lib/server/mobile-bookings";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const bookings = await prisma.amenityBooking.findMany({ where: { residentId: resident.id }, orderBy: { startAt: "desc" }, take: 200 });
  return NextResponse.json(bookings.map(serializeBooking));
});

const hhmm = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm");
const body = z.object({
  amenityId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  start: hhmm,
  end: hhmm,
  guests: z.coerce.number().int().min(0).max(100).default(0),
  note: z.string().trim().max(300).optional(),
});

/** Books a facility. It stays Pending until the office confirms it on the amenity page. */
export const POST = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const input = body.parse(await req.json());
  const amenity = await prisma.amenity.findUnique({ where: { id: input.amenityId } });
  if (!amenity || amenity.status === "Closed") throw new HttpError(404, "This facility is not available");

  const startAt = dayjs(`${input.date}T${input.start}`);
  const endAt = dayjs(`${input.date}T${input.end}`);
  if (!startAt.isValid() || !endAt.isAfter(startAt)) throw new HttpError(400, "End time must be after start time");
  if (startAt.isBefore(dayjs())) throw new HttpError(400, "Choose a time in the future");

  const clash = await prisma.amenityBooking.findFirst({
    where: {
      room: amenity.title,
      status: { notIn: ["Cancelled", "Rejected"] },
      startAt: { lt: endAt.toDate() },
      endAt: { gt: startAt.toDate() },
    },
  });
  if (clash) throw new HttpError(409, "This time slot is already booked. Please choose another time.");

  const kind = bookingKind(amenity.title, amenity.icon);
  const prefix = { GYM: "GB", POOL: "PB", MEETING: "MR", BBQ: "BQ", EVENT: "EH" }[kind]!;
  const booking = await prisma.$transaction(async (tx) => {
    const created = await tx.amenityBooking.create({
      data: {
        code: await nextCode(tx, prefix),
        kind,
        residentId: resident.id,
        unitId: resident.unitId,
        room: amenity.title,
        startAt: startAt.toDate(),
        endAt: endAt.toDate(),
        guests: input.guests,
        note: input.note || null,
        status: "Pending",
      },
    });
    await queueBookingEmails(tx, created.id);
    return created;
  });
  return NextResponse.json(serializeBooking(booking), { status: 201 });
});
