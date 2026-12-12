import { appDayjs } from "@/lib/date-time";
import { detailText } from "./visitor-pass-detail";

export type ApprovalEvent = { kind: "created" | "requested"; timestamp: string };

/** Do not infer decision events: only show timestamps actually recorded by the API. */
export function approvalTimeline(row: Record<string, unknown> & { _raw?: Record<string, unknown> }): ApprovalEvent[] {
  const raw = row._raw ?? {};
  const created = detailText(raw.createdAt);
  const requested = detailText(raw.requestedAt) ?? detailText(row.requestedAt);
  const events: (ApprovalEvent | undefined)[] = [
    created ? { kind: "created", timestamp: created } : undefined,
    requested ? { kind: "requested", timestamp: requested } : undefined,
  ];
  const timestamp = (value: string) => {
    try {
      const parsed = appDayjs(value);
      return parsed.isValid() ? parsed.valueOf() : Number.NaN;
    } catch { return Number.NaN; }
  };
  return events.filter((event): event is ApprovalEvent => !!event).sort((a, b) => {
    const left = timestamp(a.timestamp), right = timestamp(b.timestamp);
    return Number.isFinite(left) && Number.isFinite(right) ? left - right : Number.isFinite(left) ? -1 : Number.isFinite(right) ? 1 : 0;
  });
}
