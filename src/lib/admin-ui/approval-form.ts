import { z } from "zod";
import { appISOString } from "@/lib/date-time";
import { APPROVAL_STATUSES } from "./visitor-approval-nav";

export const approvalGates = ["Main Gate", "Back Gate", "Parking Gate"] as const;

export type ApprovalDraft = {
  visitorName: string;
  hostUnitId: string;
  gate: string;
  purpose: string;
  requestedAt: string;
  notes: string;
  securityOfficer: string;
  status: string;
};

export function emptyApprovalDraft(now = new Date()): ApprovalDraft {
  return {
    visitorName: "", hostUnitId: "", gate: "Main Gate", purpose: "",
    requestedAt: appISOString(now), notes: "", securityOfficer: "", status: "Pending",
  };
}

export function approvalDraftFromRecord(raw: Record<string, unknown>): ApprovalDraft {
  const text = (value: unknown) => typeof value === "string" ? value : "";
  return {
    visitorName: text(raw.visitorName), hostUnitId: text(raw.hostUnitId), gate: text(raw.gate),
    purpose: text(raw.purpose), requestedAt: text(raw.requestedAt), notes: text(raw.notes),
    securityOfficer: text(raw.securityOfficer), status: text(raw.status),
  };
}

/** Restore only known, bounded draft fields, keeping omitted edit values intact. */
export function restoreApprovalDraft(saved: unknown, baseline: ApprovalDraft): ApprovalDraft {
  const draft = { ...baseline };
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return draft;
  const value = saved as Record<string, unknown>;
  for (const key of Object.keys(draft) as (keyof ApprovalDraft)[]) {
    if (typeof value[key] === "string" && value[key].length <= 10000) draft[key] = value[key];
  }
  return draft;
}

export function approvalFormSchema(original?: ApprovalDraft) {
  return z.object({
    visitorName: z.string().trim().min(1, "nameRequired").refine((value) => value.length <= 100 || value === original?.visitorName.trim(), "nameTooLong"),
    hostUnitId: z.string().trim().min(1, "unitRequired"),
    gate: z.string().trim().min(1, "gateRequired"),
    purpose: z.string().trim().refine((value) => value.length <= 200 || value === original?.purpose.trim(), "purposeTooLong"),
    requestedAt: z.string().refine((value) => Boolean(value.trim()) && Number.isFinite(Date.parse(value)), "requestedRequired"),
    notes: z.string().trim().refine((value) => value.length <= 2000 || value === original?.notes.trim(), "notesTooLong"),
    securityOfficer: z.string().trim().refine((value) => value.length <= 100 || value === original?.securityOfficer.trim(), "officerTooLong"),
    status: z.string().refine((value) => APPROVAL_STATUSES.some((status) => status === value) || (!!original?.status && value === original.status), "statusInvalid"),
  }).strict();
}
