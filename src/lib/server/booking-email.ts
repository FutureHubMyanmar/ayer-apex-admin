import { managementEmail } from "./management-email";
import type { Prisma, PrismaClient } from "@prisma/client";
import { formatAppTime } from "@/lib/date-time";
import { deliverEmail, dueEmail, activeManagers } from "./email-delivery";

export async function queueBookingEmails(tx: Prisma.TransactionClient, bookingId: string) {
  if (process.env.EMAIL_ENABLED !== "true") return;
  const users = await tx.user.findMany({ where: activeManagers, select: { id: true } });
  if (!users.length) {
    console.warn("[BookingEmail] No active Managers");
    return;
  }
  await tx.bookingEmailDelivery.createMany({
    data: users.map(({ id }) => ({ bookingId, userId: id })),
    skipDuplicates: true,
  });
}

const select = {
  code: true, kind: true, room: true, startAt: true, endAt: true, guests: true, status: true, note: true,
  unit: { select: { unitNumber: true } }, resident: { select: { name: true } },
} satisfies Prisma.AmenityBookingSelect;

type Booking = Prisma.AmenityBookingGetPayload<{ select: typeof select }>;

export function bookingMessage(booking: Booking, base: string) {
  const url = new URL("/dashboard/amenities/" + encodeURIComponent(booking.kind.toLowerCase()), base);
  const time = (date: Date) => formatAppTime(date, "DD MMM YYYY, hh:mm A");
  return managementEmail({
    title: "New amenity booking", code: booking.code, item: "booking", url,
    intro: "A new booking has been submitted for " + (booking.room || booking.kind) + ".",
    fields: [
      ["Booking ID", booking.code],
      ["Unit number", booking.unit?.unitNumber ?? "—"],
      ["Resident", booking.resident?.name ?? "—"],
      ["Facility", booking.room || booking.kind],
      ["Start (Myanmar time)", time(booking.startAt)],
      ...(booking.endAt ? [["End (Myanmar time)", time(booking.endAt)] as [string, string]] : []),
      ...(booking.kind === "GYM" || booking.kind === "MEETING"
        ? [] : [["Guests", String(booking.guests)] as [string, string]]),
      ...(booking.note ? [["Note", booking.note] as [string, string]] : []),
      ["Status", booking.status],
    ],
  });
}

export async function deliverBookingEmail(db: PrismaClient, send: (email: string, booking: Booking) => Promise<void>) {
  const queue = db.bookingEmailDelivery;
  const job = await queue.findFirst(dueEmail(new Date()));
  if (!job) return false;
  const { bookingId, userId } = job;
  return deliverEmail<Booking>(job,
    ({ where, data }) => queue.updateMany({ where: { bookingId, userId, ...where }, data }),
    async () => {
      const user = await db.user.findFirst({ where: { ...activeManagers, id: userId }, select: { email: true } });
      const record = await db.amenityBooking.findUnique({ where: { id: bookingId }, select });
      return { email: user?.email, record };
    },
    send,
  );
}
