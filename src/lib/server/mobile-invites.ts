import { appDayjs as dayjs, appISOString } from "@/lib/date-time";
import { d } from "@/lib/server/format";

/**
 * Visitor invites are visitor passes for the resident's unit. The pass code (e.g. VP-012)
 * is what the app shows as a QR code; security looks it up on the Visitor Passes page.
 * The visit type (Guest / Contractor / Delivery …) is stored at the start of "purpose".
 */
export const VISIT_TYPES = ["Guest", "Contractor", "Delivery", "Self Invite"] as const;

export function serializePass(p: { id: string; code: string; visitorName: string; phone: string | null; vehicleNo: string | null; purpose: string | null; validFrom: Date; validTo: Date; status: string; createdAt: Date }) {
  const [head, ...rest] = (p.purpose ?? "").split(": ");
  const visitType = VISIT_TYPES.find((t) => head.startsWith(t)) ?? "Guest";
  const expired = p.status === "Active" && dayjs(p.validTo).isBefore(dayjs().startOf("day"));
  return {
    id: p.id,
    code: p.code,
    name: p.visitorName,
    phone: p.phone,
    vehicleNo: p.vehicleNo,
    visitType,
    detail: head.slice(visitType.length).replace(/^\s*\(|\)\s*$/g, "") || null,
    notes: rest.join(": ") || null,
    date: d(p.validFrom),
    validTo: d(p.validTo),
    status: expired ? "Expired" : p.status === "Revoked" ? "Cancelled" : dayjs(p.validFrom).isAfter(dayjs().endOf("day")) ? "Upcoming" : p.status,
    createdAt: appISOString(p.createdAt),
  };
}
