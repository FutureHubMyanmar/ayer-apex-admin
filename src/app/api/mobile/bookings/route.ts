import { NextResponse } from "next/server";
import { z } from "zod";
import { appDayjs as dayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";
import { queueBookingEmails } from "@/lib/server/booking-email";
import { bookingKind, serializeBooking } from "@/lib/server/mobile-bookings";
import { mobilePage, mobilePageOptions } from "@/lib/server/mobile-pagination";

export const dynamic = "force-dynamic";

export const GET = handle(async (req: Request) => {
  const resident = await requireResident(req);
  const where = { residentId: resident.id };
  const orderBy = [{ startAt: "desc" }, { id: "desc" }] as const;
  const page = mobilePageOptions(new URL(req.url).searchParams);
  if (!page) {
    const bookings = await prisma.amenityBooking.findMany({ where, orderBy: [...orderBy], take: 200 });
    return NextResponse.json(bookings.map(serializeBooking));
  }

  const rows = await prisma.amenityBooking.findMany({ where, orderBy: [...orderBy], select: { id: true, startAt: true, status: true } });
  const now = new Date();
  const upcoming = (row: typeof rows[number]) => row.startAt > now && !["Cancelled", "Rejected"].includes(row.status);
  const filter = page.filter.toLowerCase();
  const filtered = filter === "upcoming" ? rows.filter(upcoming) : filter === "past" ? rows.filter(row => !upcoming(row)) : rows;
  const { items, nextCursor, totalCount } = mobilePage(filtered, page, row => row.id);
  const bookings = await prisma.amenityBooking.findMany({ where: { ...where, id: { in: items.map(row => row.id) } }, orderBy: [...orderBy] });
  return NextResponse.json({
    items: bookings.map(serializeBooking),
    nextCursor,
    totalCount,
    summary: {
      total: rows.length,
      upcoming: rows.filter(upcoming).length,
      confirmed: rows.filter(row => ["confirmed", "approved"].includes(row.status.trim().toLowerCase())).length,
      pending: rows.filter(row => ["pending", "requested"].includes(row.status.trim().toLowerCase())).length,
    },
  });
});

const hhmm = z.string().regex(/^\d{2}:\d{2}$/, "Use HH:mm");
const body = z.object({
  amenityId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  start: hhmm,
  end: hhmm,
  guests: z.coerce.number().int().min(0).max(100).default(0),
  trainer: z.boolean().optional().default(false),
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
        amenityId: amenity.id,
        startAt: startAt.toDate(),
        endAt: endAt.toDate(),
        guests: input.guests,
        // Personal trainer only applies to gym sessions.
        trainer: kind === "GYM" && input.trainer,
        note: input.note || null,
        status: "Pending",
      },
    });
    await queueBookingEmails(tx, created.id);

    const rawUnit = resident.unit?.unitNumber?.trim();
    const unitLabel = rawUnit
      ? (/^(unit|room)\b/i.test(rawUnit) ? rawUnit : `Unit #${rawUnit}`)
      : "";
    const facilityLower = amenity.title.trim().toLowerCase();
    const dateStr = startAt.format("D MMM YYYY");
    const timeRange = `from ${startAt.format("h:mm A")} to ${endAt.format("h:mm A")}`;
    const now = new Date();
    const title = `New booking request for the ${facilityLower}`;
    const message = `A resident${unitLabel ? ` of ${unitLabel}` : ""} has requested the ${facilityLower} for ${dateStr} ${timeRange}. Please check availability in the Sky Haven web portal.`;
    const [users, managerStaff] = await Promise.all([
      tx.user.findMany({
        where: {
          status: "Active",
          role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } },
        },
        select: { id: true },
      }),
      tx.staff.findMany({
        where: {
          status: "Active",
          OR: [
            { staffType: { is: { status: "Active", name: { contains: "manager", mode: "insensitive" } } } },
            { position: { contains: "manager", mode: "insensitive" } },
          ],
        },
        select: { id: true },
      }),
    ]);
    for (const user of users) {
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          userId: user.id,
          type: "BOOKING_REQUESTED",
          title,
          message,
          createdAt: now,
        },
      });
    }
    for (const person of managerStaff) {
      await tx.notification.create({
        data: {
          code: await nextCode(tx, "NOT"),
          staffId: person.id,
          type: "BOOKING_REQUESTED",
          title,
          message,
          createdAt: now,
        },
      });
      await tx.pushDelivery.create({
        data: {
          staffId: person.id,
          title,
          body: message,
          data: { type: "BOOKING_REQUESTED", bookingId: created.id, bookingCode: created.code, facility: amenity.title },
        },
      });
    }

    return created;
  });
  return NextResponse.json(serializeBooking(booking), { status: 201 });
});
