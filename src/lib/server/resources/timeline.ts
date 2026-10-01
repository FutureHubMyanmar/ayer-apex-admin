import { dt } from "@/lib/server/format";
import type { Row } from "./types";

export type TimelineStep = { title: string; date: string; description: string; status: "completed" | "active" | "pending" };

/**
 * Builds a progress timeline from a record's current status.
 * `steps` are [status, title, description]; steps before the current status are completed.
 */
export function statusTimeline(r: Row, steps: [string, string, string][], doneStatuses: string[]): TimelineStep[] {
  const idx = Math.max(steps.findIndex(([s]) => s === r.status), 0);
  const done = doneStatuses.includes(r.status);
  return steps.map(([, title, description], i) => ({
    title,
    description,
    date: i === 0 ? dt(r.createdAt) : i === idx ? dt(r.updatedAt) : "-",
    status: i < idx || (done && i === idx) ? "completed" : i === idx ? "active" : "pending",
  }));
}
