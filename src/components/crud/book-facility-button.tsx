"use client";

import { Button, type ButtonProps } from "@mantine/core";
import { isBbqFacility } from "@/lib/bbq-facility";
import Link from "next/link";

export function bookingScreenFor(name: string, icon?: string) {
  if (isBbqFacility(name, icon)) return "bbq";
  const t = name.toLowerCase();
  if (/\b(gym(?:nasium)?|fitness)\b/.test(t)) return "gym";
  if (/\b(pool|swim(?:ming)?)\b/.test(t)) return "pool";
  if (/\b(events?|function|banquet|ballroom)\b/.test(t)) return "event";
  if (/\b(meeting|conference|boardroom)\b/.test(t)) return "meeting";
  return "event";
}

export function BookFacilityButton({ name, icon, children, ...props }: ButtonProps & { name: string; icon?: string; children: React.ReactNode }) {
  return (
    <Button {...props} component={Link} href={{ pathname: `/dashboard/amenities/${bookingScreenFor(name, icon)}`, query: { book: name } }}>
      {children}
    </Button>
  );
}
