"use client";

import { Button, type ButtonProps } from "@mantine/core";
import { useCrud } from "./use-crud";

/** Which amenity booking list a facility's bookings belong to, from its name (same rule as the mobile app). */
export function bookingResourceFor(name: string) {
  const t = name.toLowerCase();
  if (t.includes("gym") || t.includes("fitness")) return "gym-bookings";
  if (t.includes("pool") || t.includes("swim")) return "pool-bookings";
  if (t.includes("meeting") || t.includes("function") || t.includes("conference")) return "meeting-bookings";
  return "event-bookings";
}

/** Opens the booking form for a facility / amenity, pre-filled with its name. */
export function BookFacilityButton({ name, children, ...props }: ButtonProps & { name: string; children: React.ReactNode }) {
  const bookings = useCrud(bookingResourceFor(name));
  return (
    <>
      {bookings.modal}
      <Button {...props} onClick={() => bookings.openCreate({ room: name, note: `Booking for ${name}` })}>
        {children}
      </Button>
    </>
  );
}
