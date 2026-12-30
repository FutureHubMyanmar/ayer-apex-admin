import { employeeRoleWhere } from "@/lib/server/employee-role";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { nextCode } from "@/lib/server/codes";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";
import { serializeBooking } from "@/lib/server/mobile-bookings";

export const dynamic = "force-dynamic";

/** Cancels one of the resident's own upcoming bookings. */
export const DELETE = handle(async (req: Request, context: { params: Promise<{ id: string }> }) => {
  const params = await context.params;
  const resident = await requireResident(req);
  const booking = await prisma.amenityBooking.findFirst({ where: { id: params.id, residentId: resident.id } });
  if (!booking) throw new HttpError(404, "Booking not found");
  if (booking.startAt < new Date()) throw new HttpError(400, "Past bookings can't be cancelled");

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.amenityBooking.update({ where: { id: booking.id }, data: { status: "Cancelled" } });
    const now = new Date();
    const unitNum = resident.unit?.unitNumber?.trim();
    const title = `Booking cancelled (${row.code})`;
    const message = `${resident.name}${unitNum ? ` (Unit ${unitNum})` : ""} cancelled their ${row.room} booking.`;
    const [users, managerStaff] = await Promise.all([
      tx.user.findMany({
        where: { status: "Active", role: { is: { status: "Active", name: { in: ["Super Admin", "Admin", "Manager"] } } } },
        select: { id: true },
      }),
      tx.staff.findMany({
        where: { status: "Active", ...employeeRoleWhere({ in: ["Manager"], mode: "insensitive" }) },
        select: { id: true },
      }),
    ]);
    for (const user of users) {
      await tx.notification.create({
        data: { code: await nextCode(tx, "NOT"), userId: user.id, type: "BOOKING_UPDATED", title, message, createdAt: now },
      });
    }
    for (const person of managerStaff) {
      await tx.notification.create({
        data: { code: await nextCode(tx, "NOT"), staffId: person.id, type: "BOOKING_UPDATED", title, message, createdAt: now },
      });
      await tx.pushDelivery.create({
        data: { staffId: person.id, title, body: message, data: { type: "BOOKING_UPDATED", bookingId: row.id, bookingCode: row.code, status: "Cancelled" } },
      });
    }
    return row;
  });

  return NextResponse.json(serializeBooking(updated));
});
