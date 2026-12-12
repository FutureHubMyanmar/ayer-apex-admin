"use client";

/** Pilot status badge: full status text (never colour alone), amber/green/red/gray. */
import { Badge } from "@mantine/core";

export const approvalStatusColor: Record<string, string> = {
  Pending: "orange",
  Approved: "green",
  Rejected: "red",
};

export function approvalStatusLabel(status: string, lang: string): string {
  if (lang !== "mm") return status;
  if (status === "Pending") return "စောင့်ဆိုင်းနေဆဲ";
  if (status === "Approved") return "အတည်ပြုပြီး";
  if (status === "Rejected") return "ပယ်ချပြီး";
  return status;
}

export function VisitorApprovalStatusBadge({
  status,
  lang = "en",
  size = "md",
}: {
  status: string;
  lang?: string;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <Badge variant="light" color={approvalStatusColor[status] ?? "gray"} fw={700} size={size}>
      {approvalStatusLabel(status, lang)}
    </Badge>
  );
}
