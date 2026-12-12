import { z } from "zod";
import { appISOString } from "@/lib/date-time";

export const deliveryStatuses = ["Arrived", "Delivered", "Returned"] as const;
export const deliveryGates = ["Main Gate", "Back Gate", "Parking Gate"] as const;

export type DeliveryDraft = {
  company: string;
  driverName: string;
  phone: string;
  unitId: string;
  recipientName: string;
  item: string;
  gate: string;
  arrival: string;
  departure: string;
  status: string;
};

export function emptyDeliveryDraft(now = new Date()): DeliveryDraft {
  return {
    company: "", driverName: "", phone: "", unitId: "", recipientName: "", item: "",
    gate: "Main Gate", arrival: appISOString(now), departure: "", status: "Arrived",
  };
}

export function deliveryDraftFromRecord(raw: Record<string, unknown>): DeliveryDraft {
  const text = (value: unknown) => typeof value === "string" ? value : "";
  return {
    company: text(raw.company), driverName: text(raw.driverName), phone: text(raw.phone),
    unitId: text(raw.unitId), recipientName: text(raw.recipientName), item: text(raw.item),
    gate: text(raw.gate), arrival: text(raw.arrival), departure: text(raw.departure), status: text(raw.status),
  };
}

/** Retain a recoverable draft without accepting arbitrary fields or unbounded values. */
export function restoreDeliveryDraft(saved: unknown, baseline: DeliveryDraft): DeliveryDraft {
  const draft = { ...baseline };
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return draft;
  const value = saved as Record<string, unknown>;
  for (const key of Object.keys(draft) as (keyof DeliveryDraft)[]) {
    if (typeof value[key] === "string" && value[key].length <= 10000) draft[key] = value[key];
  }
  return draft;
}

const validTimestamp = (value: string) => Boolean(value.trim()) && Number.isFinite(Date.parse(value));
const phone = z.string().trim().max(32, "phoneInvalid").refine((value) => {
  if (!value) return true;
  const digits = value.replace(/\D/g, "");
  return /^\+?[0-9 ().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}, "phoneInvalid");

export function deliveryFormSchema(original?: DeliveryDraft) {
  return z.object({
    company: z.string().trim().min(1, "companyRequired").max(100, "companyTooLong"),
    driverName: z.string().trim().max(100, "driverTooLong"),
    phone,
    unitId: z.string().trim().min(1, "unitRequired"),
    recipientName: z.string().trim().max(100, "recipientTooLong"),
    item: z.string().trim().min(1, "itemRequired").max(200, "itemTooLong"),
    gate: z.string().trim().min(1, "gateRequired"),
    arrival: z.string().refine(validTimestamp, "arrivalRequired"),
    departure: z.string().refine((value) => !value || validTimestamp(value), "departureInvalid"),
    status: z.string().refine((value) => deliveryStatuses.some((status) => status === value) || (!!original?.status && value === original.status), "statusInvalid"),
  }).strict().superRefine((value, context) => {
    if (validTimestamp(value.arrival) && value.departure && validTimestamp(value.departure) && Date.parse(value.departure) < Date.parse(value.arrival)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["departure"], message: "departureOrder" });
    }
  }).transform((value) => ({
    ...value,
    phone: value.phone ? (value.phone.startsWith("+") ? "+" : "") + value.phone.replace(/\D/g, "") : "",
  }));
}
