import { z } from "zod";
import { customFieldLabels } from "../custom-field-labels";
import { Prisma, type AmenityBooking } from "@prisma/client";
import { HttpError } from "./session";
import { nextCode } from "./codes";
import type { Tx } from "./resources/types";

export { bookingTypes } from "../amenity-booking-status";
export const priceKey = (kind: string) => "booking-price-" + kind;

const defaultBookingPrice = z.object({ price: z.number().nullable(), customFields: customFieldLabels });
export function readDefaultBookingPrice(value: unknown) {
  if (typeof value === "number") return { price: value, customFields: [] };
  return defaultBookingPrice.safeParse(value).data ?? { price: null, customFields: [] };
}

async function facilityPrice(tx: Tx, booking: AmenityBooking) {
  if (booking.amenityId) {
    const amenity = await tx.amenity.findUnique({ where: { id: booking.amenityId } });
    if (amenity?.bookingPrice != null) return amenity.bookingPrice;
    // A mobile amenity can share its name with a separately priced property facility.
    if (!amenity) return null;
    const facilities = await tx.facility.findMany({
      where: { name: { equals: amenity.title, mode: "insensitive" } },
      select: { bookingPrice: true }, take: 2,
    });
    return facilities.length === 1 ? facilities[0].bookingPrice : null;
  }
  // Older and manually entered bookings identify the facility by room name.
  if (!booking.room) return null;
  const name = { equals: booking.room.trim(), mode: "insensitive" as const };
  const select = { bookingPrice: true };
  const facilities = await tx.facility.findMany({ where: { name }, select });
  const amenities = await tx.amenity.findMany({ where: { title: name }, select });
  const prices = [...facilities, ...amenities].map(row => row.bookingPrice).filter(price => price !== null);
  return prices.length && prices.every(price => price.equals(prices[0])) ? prices[0] : null;
}

// Both approval paths already hold the booking row lock in the same transaction.
export async function issueBookingBill(tx: Tx, bookingId: string) {
  const booking = await tx.amenityBooking.findUniqueOrThrow({
    where: { id: bookingId }, include: { bill: true },
  });
  if (booking.bill || !["Approved", "Confirmed"].includes(booking.status)) return;
  // Booking forms display minutes. Ignore hidden seconds left by date pickers.
  const minute = (date: Date) => new Date(Math.floor(date.getTime() / 60000) * 60000);
  const startAt = minute(booking.startAt);
  const endAt = booking.endAt && minute(booking.endAt);
  if (!endAt || endAt <= startAt) {
    throw new HttpError(400, "Enter an end time after the start time before approving this booking.");
  }
  let hourlyRate = await facilityPrice(tx, booking);
  if (hourlyRate === null) {
    const fallback = await tx.setting.findUnique({ where: { key: priceKey(booking.kind) } });
    const { price } = readDefaultBookingPrice(fallback?.value);
    if (price !== null) hourlyRate = new Prisma.Decimal(price);
  }
  // Keep a manually entered total. Round only the final prorated charge.
  const amount = booking.amount ?? hourlyRate?.mul(endAt.getTime() - startAt.getTime())
    .div(3_600_000).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP) ?? null;
  if (amount?.gt("999999999999.99")) {
    throw new HttpError(400, "Booking amount exceeds the billing limit.");
  }
  await tx.amenityBooking.update({
    where: { id: bookingId },
    data: { amount, bill: { create: {
      code: await nextCode(tx, "BK-BILL-{YEAR}"), startAt, endAt,
      hourlyRate: booking.amount === null ? hourlyRate : null,
    } } },
  });
}
