import { z } from "zod";
import { appDayjs } from "@/lib/date-time";

export const visitorPassTypes = ["Single Entry", "Multiple Entry", "Contractor"] as const;
export const visitorPassStatuses = ["Active", "Pending"] as const;
export const visitorPassEditStatuses = ["Active", "Pending", "Expired", "Revoked"] as const;

export type VisitorPassDraft = {
  visitorName: string;
  phone: string;
  vehicleNo: string;
  hostUnitId: string;
  purpose: string;
  type: string;
  validFrom: string;
  validTo: string;
  status: string;
};

export function validCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const optionalPhone = z.string().trim().max(32, "phoneInvalid").refine((value) => {
  if (!value) return true;
  const digits = value.replace(/\D/g, "");
  return /^\+?[0-9 ().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}, "phoneInvalid").transform((value) => value ? (value.startsWith("+") ? "+" : "") + value.replace(/\D/g, "") : "");

/** Shared validation for the create form and its API endpoint. */
export function visitorPassCreateSchema(today = appDayjs().format("YYYY-MM-DD"), edit = false, original?: Pick<VisitorPassDraft, "validFrom" | "validTo">) {
  return z.object({
    visitorName: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
    phone: optionalPhone,
    vehicleNo: z.string().trim().max(40, "vehicleTooLong").refine((value) => !value || (/^[\p{L}\p{M}\p{N}\s.\-/]+$/u.test(value) && /[\p{L}\p{N}]/u.test(value)), "vehicleInvalid"),
    hostUnitId: z.string().trim().min(1, "hostRequired"),
    purpose: z.string().trim().max(200, "purposeTooLong"),
    type: z.enum(visitorPassTypes, { errorMap: () => ({ message: "typeInvalid" }) }),
    validFrom: z.string().refine(validCalendarDate, "dateRequired"),
    validTo: z.string().refine(validCalendarDate, "dateRequired"),
    status: edit ? z.enum(visitorPassEditStatuses, { errorMap: () => ({ message: "statusInvalid" }) }) : z.enum(visitorPassStatuses, { errorMap: () => ({ message: "statusInvalid" }) }),
  }).strict().superRefine((value, context) => {
    for (const field of ["validFrom", "validTo"] as const) {
      if (validCalendarDate(value[field]) && value[field] < today && (!edit || value[field] !== original?.[field])) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: "datePast" });
      }
    }
    if (validCalendarDate(value.validFrom) && validCalendarDate(value.validTo)) {
      if (value.validTo < value.validFrom) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: ["validTo"], message: "dateOrder" });
      }
    }
  });
}

export function emptyVisitorPassDraft(today: string): VisitorPassDraft {
  return {
    visitorName: "", phone: "", vehicleNo: "", hostUnitId: "", purpose: "",
    type: "Single Entry", validFrom: today, validTo: today, status: "Active",
  };
}

/** Read the original values rather than formatted display placeholders. */
export function visitorPassDraftFromRecord(raw: Record<string, unknown>): VisitorPassDraft {
  const text = (value: unknown) => typeof value === "string" ? value : "";
  const date = (value: unknown) => {
    if (typeof value !== "string" || !value) return "";
    try {
      const parsed = appDayjs(value);
      return parsed.isValid() ? parsed.format("YYYY-MM-DD") : "";
    } catch { return ""; }
  };
  return {
    visitorName: text(raw.visitorName), phone: text(raw.phone), vehicleNo: text(raw.vehicleNo),
    hostUnitId: text(raw.hostUnitId), purpose: text(raw.purpose), type: text(raw.type),
    validFrom: date(raw.validFrom), validTo: date(raw.validTo), status: text(raw.status),
  };
}

/** Ignore malformed stored fields while preserving valid unfinished entries. */
export function restoreVisitorPassDraft(saved: unknown, today: string, edit = false): VisitorPassDraft {
  const initial = emptyVisitorPassDraft(today);
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return initial;
  const value = saved as Record<string, unknown>;
  for (const key of ["visitorName", "phone", "vehicleNo", "hostUnitId", "purpose", "validFrom", "validTo"] as const) {
    if (typeof value[key] === "string" && value[key].length <= 10000) initial[key] = value[key];
  }
  if (typeof value.type === "string" && value.type.length <= 100 && (edit || visitorPassTypes.some((type) => type === value.type))) initial.type = value.type;
  if (typeof value.status === "string" && value.status.length <= 100 && (edit || visitorPassStatuses.some((status) => status === value.status))) initial.status = value.status;
  return initial;
}
