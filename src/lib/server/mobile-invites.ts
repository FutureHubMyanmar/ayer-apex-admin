import { z } from "zod";
import type { PrismaClient } from "@prisma/client";
import { validVisitorDateTime, visitorValidityTime } from "@/lib/admin-ui/visitor-pass-create";
import { appDayjs as dayjs, appISOString } from "@/lib/date-time";
import { d } from "@/lib/server/format";
import { describeVisitorDoorQr, isGatePassActive, visitorDoorQrSelection } from "@/lib/visitor-door-qr";
import { visitorDoorCreate } from "@/lib/server/hikcentral/visitor-door";

/**
 * Visitor invites are visitor passes for the resident's unit. Security can look up
 * the reference code (e.g. VP-012) on the Visitor Passes page.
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

export function visitorRequestSubmittedMessage(unitNumber: string | null | undefined, validFrom: Date, validTo: Date) {
  const number = unitNumber?.trim().replace(/^#/, "");
  const unit = number ? `Unit #${number}` : null;
  const start = dayjs(validFrom);
  const end = dayjs(validTo);
  const startDate = start.format("D MMM YYYY");
  const endDate = end.format("D MMM YYYY");
  const allDay = +start === +start.startOf("day") && +end === +end.endOf("day");
  const sameDay = startDate === endDate;
  const range = allDay
    ? sameDay ? `for ${startDate}` : `from ${startDate} to ${endDate}`
    : sameDay
      ? `for ${startDate} from ${start.format("h:mm A")} to ${end.format("h:mm A")}`
      : `from ${start.format("D MMM YYYY [at] h:mm A")} to ${end.format("D MMM YYYY [at] h:mm A")}`;
  return {
    title: unit ? `New visitor invitation for ${unit}` : "New visitor invitation",
    message: `A resident${unit ? ` of ${unit}` : ""} has created a visitor invitation ${range}. View the pass in Visitor Registration.`,
  };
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

export const mobileInviteInclude = {
  doorCredential: visitorDoorQrSelection,
  mobileInviteApproval: { select: { status: true } },
} as const;

export async function restoreLegacyGuestInvites(db: PrismaClient, provisionQr: boolean) {
  const candidates = await db.visitorPass.findMany({
    where: {
      hostUnitId: { not: null }, invitedByResidentId: { not: null }, validTo: { gt: new Date() },
      OR: [
        { status: "Pending", mobileInviteApproval: { status: "Pending" } },
        ...(provisionQr ? [{ status: "Active", mobileInviteApproval: { status: "Approved" }, doorCredential: null }] : []),
      ],
    },
    select: { id: true },
  });
  for (const { id } of candidates) {
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "VisitorPass" WHERE id = ${id} FOR UPDATE`;
      const pass = await tx.visitorPass.findUnique({ where: { id }, include: mobileInviteInclude });
      if (!pass?.hostUnitId || !pass.invitedByResidentId || pass.validTo <= new Date()) return;
      const pending = pass.status === "Pending" && pass.mobileInviteApproval?.status === "Pending";
      const active = pass.status === "Active" && pass.mobileInviteApproval?.status === "Approved";
      if (!pending && !(active && provisionQr && !pass.doorCredential)) return;
      const doorCredential = provisionQr && !pass.doorCredential ? visitorDoorCreate({ ...pass, status: "Active" }) : undefined;
      if (!pending && !doorCredential) return;
      await tx.visitorPass.update({
        where: { id },
        data: {
          status: "Active",
          doorCredential,
          mobileInviteApproval: pending ? { update: { status: "Approved" } } : undefined,
        },
      });
    });
  }
}

export function serializePass(p: { id: string; code: string; visitorName: string; phone: string | null; vehicleNo: string | null; purpose: string | null; validFrom: Date; validTo: Date; status: string; type?: string; createdAt: Date; doorCredential?: { status: string } | null; mobileInviteApproval?: { status: string } | null }) {
  const [head, ...rest] = (p.purpose ?? "").split(": ");
  const visitType = VISIT_TYPES.find((t) => head.startsWith(t)) ?? "Guest";
  const now = new Date();
  const validFrom = d(p.validFrom);
  const approval = p.mobileInviteApproval;
  const expired = (p.status === "Active" || (approval && p.status === "Pending")) && p.validTo <= now;
  const released = !approval || approval.status === "Approved";
  const pass = { ...p, type: p.type ?? "Single Entry" };
  let status = p.status;
  if (p.status === "Revoked") status = "Cancelled";
  else if (expired) status = "Expired";
  else if (!released && approval) status = approval.status;
  else if ((!approval || isGatePassActive(pass)) && p.validFrom > now) status = "Upcoming";

  return {
    id: p.id,
    code: released ? p.code : null,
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
    status,
    qrShared: released,
    createdAt: appISOString(p.createdAt),
    doorQr: released ? describeVisitorDoorQr(pass, `/api/mobile/invites/${encodeURIComponent(p.id)}/qr`, now) : undefined,
  };
}
