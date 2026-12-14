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

export function validVisitorDateTime(value: string): boolean {
  if (!validCalendarDate(value.slice(0, 10))) return false;
  if (value.length === 10) return true;
  return /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/.test(value) && Number.isFinite(+appDayjs(value));
}

export function visitorValidityTime(value: string, end = false) {
  const time = appDayjs(value);
  return end && validCalendarDate(value) ? time.endOf("day") : time;
}

export function unchangedVisitorValidity(value: string, original?: string) {
  return value === original || (validCalendarDate(value) && value === original?.slice(0, 10));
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
    validFrom: z.string().refine(validVisitorDateTime, "dateRequired"),
    validTo: z.string().refine(validVisitorDateTime, "dateRequired"),
    status: edit ? z.enum(visitorPassEditStatuses, { errorMap: () => ({ message: "statusInvalid" }) }) : z.enum(visitorPassStatuses, { errorMap: () => ({ message: "statusInvalid" }) }),
  }).strict().superRefine((value, context) => {
    const keepFrom = edit && original && unchangedVisitorValidity(value.validFrom, original.validFrom);
    const keepTo = edit && original && unchangedVisitorValidity(value.validTo, original.validTo);
    const from = keepFrom ? original.validFrom : value.validFrom;
    const to = keepTo ? original.validTo : value.validTo;
    for (const [field, time, keep] of [["validFrom", from, keepFrom], ["validTo", to, keepTo]] as const) {
      if (!keep && validVisitorDateTime(time) && visitorValidityTime(time).format("YYYY-MM-DD") < today) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: "datePast" });
      }
    }
    if (!(keepFrom && keepTo) && validVisitorDateTime(from) && validVisitorDateTime(to) && +visitorValidityTime(to, true) <= +visitorValidityTime(from)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["validTo"], message: "dateOrder" });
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
    if (validCalendarDate(value)) return value;
    try {
      const parsed = appDayjs(value);
      return parsed.isValid() ? parsed.format("YYYY-MM-DDTHH:mm") : "";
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
