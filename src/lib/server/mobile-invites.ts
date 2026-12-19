import { z } from "zod";
import { validVisitorDateTime, visitorValidityTime } from "@/lib/admin-ui/visitor-pass-create";
import { appDayjs as dayjs, appISOString } from "@/lib/date-time";
import { d } from "@/lib/server/format";
import { nextCode } from "@/lib/server/codes";
import type { Tx } from "@/lib/server/resources/types";
import { MANAGER_ROLES } from "@/lib/server/session";
import { describeVisitorDoorQr } from "@/lib/visitor-door-qr";
import { VISITOR_INVITE_CREATED } from "@/lib/visitor-invite-notifications";

/**
 * Visitor invites are visitor passes for the resident's unit. The pass code (e.g. VP-012)
 * is what the app shows as a QR code; security looks it up on the Visitor Passes page.
 * The visit type (Guest / Contractor / Delivery …) is stored at the start of "purpose".
 */
export const VISIT_TYPES = ["Guest", "Contractor", "Delivery", "Self Invite"] as const;

const validity = z.string().refine(validVisitorDateTime, "Use YYYY-MM-DD or an ISO date and time");

const mobileInviteFields = z.object({
  visitType: z.enum(VISIT_TYPES),
  /** e.g. contractor trade: "Electrical" */
  detail: z.string().trim().max(60).optional(),
  name: z.string().trim().min(1, "Enter the visitor's name").max(100),
  phone: z.string().trim().max(30).optional(),
  vehicleNo: z.string().trim().max(30).optional(),
  notes: z.string().trim().max(300).optional(),
  date: z.coerce.date().optional(),
  validFrom: validity.optional(),
  validTo: validity.optional(),
});

export const mobileInviteEditSchema = mobileInviteFields.omit({ date: true }).partial().strict()
  .refine((fields) => Object.keys(fields).length > 0, "Provide at least one field to update");

export function mobileInvitePurpose({ visitType, detail, notes }: { visitType: string; detail?: string | null; notes?: string | null }) {
  return `${visitType}${detail ? ` (${detail})` : ""}${notes ? `: ${notes}` : ""}`;
}

export async function notifyMobileInviteCreated(tx: Tx, passCode: string) {
  const recipients = await tx.user.findMany({
    where: {
      status: "Active",
      role: { is: { name: { in: MANAGER_ROLES }, status: "Active", permissions: { array_contains: ["visitors"] } } },
    },
    select: { id: true },
  });
  for (const user of recipients) {
    await tx.notification.create({ data: {
      code: await nextCode(tx, "NOT"),
      userId: user.id,
      type: VISITOR_INVITE_CREATED,
      title: "New visitor invite",
      message: `A resident created visitor pass ${passCode}.`,
    } });
  }
}

export const mobileInviteCreateSchema = mobileInviteFields.transform(({ date, validFrom, validTo, ...fields }, context) => {
  if (!validFrom && !date) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["validFrom"], message: "Enter the start date" });
    return z.NEVER;
  }

  const start = validFrom ? visitorValidityTime(validFrom) : dayjs(date).startOf("day");
  const end = validTo ? visitorValidityTime(validTo, true) : start.endOf("day");
  if (+end <= +start) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["validTo"], message: "End date and time must be after the start" });
    return z.NEVER;
  }

  return { ...fields, validFrom: start.toDate(), validTo: end.toDate() };
});

export function serializePass(p: { id: string; code: string; visitorName: string; phone: string | null; vehicleNo: string | null; purpose: string | null; validFrom: Date; validTo: Date; status: string; type?: string; createdAt: Date; doorCredential?: { status: string } | null }) {
  const [head, ...rest] = (p.purpose ?? "").split(": ");
  const visitType = VISIT_TYPES.find((t) => head.startsWith(t)) ?? "Guest";
  const now = new Date();
  const expired = p.status === "Active" && p.validTo <= now;
  const validFrom = d(p.validFrom);
  return {
    id: p.id,
    code: p.code,
    name: p.visitorName,
    phone: p.phone,
    vehicleNo: p.vehicleNo,
    visitType,
    detail: head.slice(visitType.length).replace(/^\s*\(|\)\s*$/g, "") || null,
    notes: rest.join(": ") || null,
    date: validFrom,
    validFrom,
    validTo: d(p.validTo),
    validFromAt: appISOString(p.validFrom),
    validToAt: appISOString(p.validTo),
    status: expired ? "Expired" : p.status === "Revoked" ? "Cancelled" : p.validFrom > now ? "Upcoming" : p.status,
    createdAt: appISOString(p.createdAt),
    doorQr: describeVisitorDoorQr({ ...p, type: p.type ?? "Single Entry" }, `/api/mobile/invites/${encodeURIComponent(p.id)}/qr`),
  };
}
