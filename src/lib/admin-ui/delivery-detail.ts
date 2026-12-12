import { detailText } from "./visitor-pass-detail";
import { appDayjs } from "@/lib/date-time";

export type DeliveryEvent = { kind: "created" | "arrival" | "departure"; timestamp: string };

/** Build a timeline only from timestamps actually present on the delivery record. */
export function deliveryTimeline(row: Record<string, unknown> & { _raw?: Record<string, unknown> }): DeliveryEvent[] {
  const raw = row._raw ?? {};
  const created = detailText(raw.createdAt);
  const arrival = detailText(raw.arrival) ?? detailText(row.arrival);
  const departure = detailText(raw.departure) ?? detailText(row.departure);
  const events: (DeliveryEvent | undefined)[] = [
    created ? { kind: "created", timestamp: created } : undefined,
    arrival ? { kind: "arrival", timestamp: arrival } : undefined,
    departure ? { kind: "departure", timestamp: departure } : undefined,
  ];
  const timestamp = (value: string) => {
    try {
      const parsed = appDayjs(value);
      return parsed.isValid() ? parsed.valueOf() : Number.NaN;
    } catch { return Number.NaN; }
  };
  return events.filter((event): event is DeliveryEvent => !!event).sort((a, b) => {
    const left = timestamp(a.timestamp), right = timestamp(b.timestamp);
    return Number.isFinite(left) && Number.isFinite(right) ? left - right : Number.isFinite(left) ? -1 : Number.isFinite(right) ? 1 : 0;
  });
}
