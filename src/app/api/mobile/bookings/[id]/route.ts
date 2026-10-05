import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handle, HttpError } from "@/lib/server/session";
import { requireResident } from "@/lib/server/mobile-auth";
import { serializeBooking } from "@/lib/server/mobile-bookings";

export const dynamic = "force-dynamic";

/** Cancels one of the resident's own upcoming bookings. */
export const DELETE = handle(async (req: Request, { params }: { params: { id: string } }) => {
  const resident = await requireResident(req);
  const booking = await prisma.amenityBooking.findFirst({ where: { id: params.id, residentId: resident.id } });
  if (!booking) throw new HttpError(404, "Booking not found");
  if (booking.startAt < new Date()) throw new HttpError(400, "Past bookings can't be cancelled");
  const updated = await prisma.amenityBooking.update({ where: { id: booking.id }, data: { status: "Cancelled" } });
  return NextResponse.json(serializeBooking(updated));
});
