import type { PrismaClient } from "@prisma/client";
import { bookingTypes } from "../amenity-booking-status";

const runtime = globalThis as typeof globalThis & { bookingCompletionTimer?: NodeJS.Timeout };

export function startBookingCompletionWorker(db: PrismaClient) {
  if (runtime.bookingCompletionTimer) return;
  let running = false;
  async function completeDueBookings() {
    if (running) return;
    running = true;
    try {
      await db.amenityBooking.updateMany({
        where: {
          kind: { in: Object.keys(bookingTypes) },
          // Earlier bookings stored the Approved status as Confirmed.
          status: { in: ["Approved", "Confirmed"] },
          endAt: { lte: new Date() },
        },
        data: { status: "Completed" },
      });
    } catch (error) {
      console.error("Could not complete ended bookings", error);
    } finally {
      running = false;
    }
  }
  runtime.bookingCompletionTimer = setInterval(completeDueBookings, 5000).unref();
  void completeDueBookings();
}
