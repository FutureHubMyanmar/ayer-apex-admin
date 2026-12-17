import type { ReactNode } from "react";
import styles from "./list-status-badge.module.css";

const groups = [
  [styles.success, ["Checked In", "Inside", "Active", "Approved", "Available", "Open", "Paid", "Published", "Generated", "High"]],
  [styles.info, ["Arrived", "Occupied", "Processing", "In Progress", "Charging", "Review", "Normal"]],
  [styles.teal, ["Delivered", "Completed", "Done", "Confirmed"]],
  [styles.purple, ["Checked Out", "Outside", "Moved Out", "Refunded", "Reserved"]],
  [styles.warning, ["Pending", "Unpaid", "Partial", "Partially Paid"]],
  [styles.orange, ["Returned", "Maintenance", "Under Maintenance", "Low"]],
  [styles.danger, ["Overdue", "Failed", "Rejected", "Revoked", "Cancelled", "Canceled"]],
] as const;

const tones = new Map(groups.flatMap(([tone, names]) =>
  names.map(name => [name.toLowerCase(), tone] as const)
));

export function statusTone(status?: string | null) {
  return tones.get(status?.trim().toLowerCase() ?? "") ?? styles.neutral;
}

export function ListStatusBadge({ status, children }: { status?: string | null; children?: ReactNode }) {
  return <span className={`${styles.badge} ${statusTone(status)}`}>{children ?? (status || "—")}</span>;
}
