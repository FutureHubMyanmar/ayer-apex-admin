import { queueBookingEmails } from "@/lib/server/booking-email";
import { z } from "zod";
import { str, optStr, ref, date, optDate, optInt, int, bool } from "@/lib/server/zod";
import { d, dt, tm } from "@/lib/server/format";
import { HttpError } from "@/lib/server/session";
import { formatBookingNotificationCopy } from "@/lib/server/mobile-bookings";
import { getResidentFcmToken, sendPushToResident } from "@/lib/server/push-notification";
import type { ResourceDef, Row } from "./types";
import { describeVisitorDoorQr, visitorDoorQrSelection } from "@/lib/visitor-door-qr";
import { guardVisitorDoorChange, visitorDoorCreate } from "@/lib/server/hikcentral/visitor-door";
import { validCalendarDate } from "@/lib/admin-ui/visitor-pass-create";
import { appDayjs, formatAppTime } from "@/lib/date-time";

export const visitorResources: Record<string, ResourceDef> = {
  visitors: {
    model: "visitor",
    prefix: "V",
    schema: z.object({
      name: str,
      phone: optStr,
      unitId: ref,
      type: str.default("Guest"),
      purpose: optStr,
      idType: optStr,
      idNumber: optStr,
      checkIn: date.default(() => new Date()),
      expectedOut: optDate,
      checkOut: optDate,
      status: str.default("Checked In"),
    }),
    include: { unit: true },
    orderBy: { checkIn: "desc" },
    label: (r) => r.name,
    toData: (input) => {
      if (input.status === "Checked Out" && !input.checkOut) input.checkOut = new Date();
      return input;
    },
    serialize: (r) => ({
      code: r.code,
      passNo: r.code,
      name: r.name,
      visitor: r.name,
      phone: r.phone ?? "-",
      unit: r.unit?.unitNumber ?? "-",
      host: r.unit?.unitNumber ?? "-",
      hostUnit: r.unit?.unitNumber ?? "-",
      type: r.type,
      purpose: r.purpose ?? "-",
      date: d(r.checkIn),
      time: tm(r.checkIn),
      checkIn: tm(r.checkIn),
      entryTime: dt(r.checkIn),
      expectedOut: tm(r.expectedOut),
      exitTime: dt(r.checkOut),
      idType: r.idType ?? "-",
      idNumber: r.idNumber ?? "-",
      duration: (() => {
        if (!r.checkOut) return "Ongoing";
        const mins = Math.round((+r.checkOut - +r.checkIn) / 60000);
        return `${Math.floor(mins / 60)}h ${mins % 60}m`;
      })(),
      status: r.status,
      // Wording used by the history page and dashboard
      historyStatus: r.status === "Checked Out" ? "Checked Out" : "Inside",
      inOut: r.status === "Checked Out" ? "Out" : "In",
      color: r.type === "Delivery" ? "pink" : r.type === "Maintenance" ? "orange" : "cyan",
    }),
  },

  "visitor-passes": {
    model: "visitorPass",
    prefix: "VP",
    permission: "visitors",
    schema: z.object({
      visitorName: str,
      phone: optStr,
      hostUnitId: ref,
      vehicleNo: optStr,
      purpose: optStr,
      validFrom: date,
      validTo: z.preprocess((value) => typeof value === "string" && validCalendarDate(value)
        ? appDayjs(value).endOf("day").toDate()
        : value, date),
      type: str.default("Single Entry"),
      status: str.default("Active"),
    }),
    include: {
      hostUnit: { include: { residents: { where: { status: "Active" }, orderBy: { createdAt: "asc" }, take: 1 } } },
      invitedByResident: { select: { name: true } },
      doorCredential: visitorDoorQrSelection,
      mobileInviteApproval: { select: { id: true } },
    },
    hidden: ["doorCredential"],
    orderBy: { validFrom: "desc" },
    label: (r) => `${r.code} ${r.visitorName}`,
    toData: async (input, tx, existing) => {
      if (existing) {
        await guardVisitorDoorChange(tx, existing.id, input);
        return input;
      }
      return { ...input, doorCredential: visitorDoorCreate({
        hostUnitId: input.hostUnitId, status: input.status, validFrom: input.validFrom, validTo: input.validTo,
      }) };
    },
    serialize: (r) => ({
      code: r.code,
      visitor: r.visitorName,
      phone: r.phone ?? "-",
      hostUnit: r.hostUnit?.unitNumber ?? "-",
      hostResidentId: r.invitedByResidentId ?? r.hostUnit?.residents?.[0]?.id,
      hostName: r.invitedByResident?.name ?? r.hostUnit?.residents?.[0]?.name ?? "-",
      vehicleNo: r.vehicleNo ?? "-",
      purpose: r.purpose ?? "-",
      registeredAt: dt(r.createdAt),
      validFrom: d(r.validFrom),
      validTo: d(r.validTo),
      validFromTime: formatAppTime(r.validFrom, "HH:mm"),
      validToTime: formatAppTime(r.validTo, "HH:mm"),
      type: r.type,
      status: r.status === "Active" && r.validTo <= new Date() ? "Expired" : r.status,
      hikPersonManaged: Boolean(r.doorCredential?.personOrgIndexCode),
      doorQr: describeVisitorDoorQr({
        status: r.status, type: r.type, validTo: r.validTo, doorCredential: r.doorCredential,
      }, `/api/visitor-dashboard/registration/${encodeURIComponent(r.id)}/qr`) ??
        (r.mobileInviteApproval ? { status: "unavailable" } : undefined),
    }),
  },

  deliveries: {
    model: "delivery",
    prefix: "DL",
    schema: z.object({
      company: str,
      driverName: optStr,
      phone: optStr,
      unitId: ref,
      recipientName: optStr,
      item: str,
      gate: str.default("Main Gate"),
      arrival: date.default(() => new Date()),
      departure: optDate,
      status: str.default("Arrived"),
    }),
    include: { unit: { include: { residents: { where: { status: "Active" }, orderBy: { createdAt: "asc" }, take: 1 } } } },
    orderBy: { arrival: "desc" },
    label: (r) => r.code,
    serialize: (r) => ({
      code: r.code,
      company: r.company,
      unit: r.unit?.unitNumber ?? "-",
      item: r.item,
      driverName: r.driverName ?? "-",
      phone: r.phone ?? "-",
      recipientResidentId: r.recipientName ? undefined : r.unit?.residents?.[0]?.id,
      recipientName: r.recipientName ?? r.unit?.residents?.[0]?.name ?? "-",
      gate: r.gate,
      arrival: dt(r.arrival),
      departure: dt(r.departure),
      status: r.status,
    }),
  },

  "visitor-approvals": {
    model: "visitorApproval",
    prefix: "SA",
    schema: z.object({
      visitorName: str,
      hostUnitId: ref,
      gate: str.default("Main Gate"),
      purpose: optStr,
      notes: optStr,
      securityOfficer: optStr,
      requestedAt: date.default(() => new Date()),
      status: str.default("Pending"),
    }),
    include: {
      hostUnit: { include: { residents: { where: { status: "Active" }, orderBy: { createdAt: "asc" }, take: 1 } } },
      mobileInvitePass: { select: {
        validFrom: true, validTo: true,
        invitedByResident: { select: { id: true, name: true } },
      } },
    },
    hidden: ["mobileInvitePass"],
    orderBy: { requestedAt: "desc" },
    label: (r) => r.code,
    toData: async (input, tx, existing) => {
      if (!existing?.mobileInvitePassId) return input;

      // Approval and cancellation both lock the pass before changing the request.
      const passId = String(existing.mobileInvitePassId);
      await tx.$queryRaw`SELECT id FROM "VisitorPass" WHERE id = ${passId} FOR UPDATE`;
      const pass = await tx.visitorPass.findUnique({
        where: { id: passId },
        include: { mobileInviteApproval: true },
      });
      const approval = pass?.mobileInviteApproval;
      if (!pass || !approval) throw new HttpError(404, "Guest invitation not found");
      const now = new Date();

      const { status, ...otherFields } = input;
      if (Object.keys(otherFields).length || (status !== "Approved" && status !== "Rejected")) {
        throw new HttpError(409, "Use Approve or Reject to update this guest request");
      }
      if (approval.status === status) return {};
      if (approval.status !== "Pending" || pass.status !== "Pending") {
        throw new HttpError(409, "Only pending guest invitations can be approved or rejected");
      }
      if (status === "Approved" && pass.validTo <= now) throw new HttpError(409, "This guest invitation has expired");
      const passStatus = status === "Approved" ? "Active" : "Rejected";
      await tx.visitorPass.update({
        where: { id: passId },
        data: { status: passStatus, doorCredential: visitorDoorCreate({ ...pass, status: passStatus }) },
      });
      return { status };
    },
    afterWrite: async (_tx, record, before) => {
      if (!record && before?.mobileInvitePassId) throw new HttpError(409, "A guest invitation request cannot be deleted separately");
    },
    serialize: (r) => ({
      code: r.code,
      visitor: r.visitorName,
      hostUnit: r.hostUnit?.unitNumber ?? "-",
      hostResidentId: r.mobileInvitePass?.invitedByResident?.id ?? r.hostUnit?.residents?.[0]?.id,
      hostName: r.mobileInvitePass?.invitedByResident?.name ?? r.hostUnit?.residents?.[0]?.name ?? "-",
      gate: r.gate,
      purpose: r.purpose ?? "-",
      notes: r.notes ?? "",
      securityOfficer: r.securityOfficer ?? "-",
      requestedAt: dt(r.requestedAt),
      status: r.status,
      mobileInvitePassId: r.mobileInvitePassId,
      mobileVisitFrom: r.mobileInvitePass ? dt(r.mobileInvitePass.validFrom) : undefined,
      mobileVisitTo: r.mobileInvitePass ? dt(r.mobileInvitePass.validTo) : undefined,
    }),
  },
};

// ---------------------------------------------------------------------------
// Amenities
// ---------------------------------------------------------------------------

const bookingSchema = z.object({
  residentId: ref,
  unitId: ref,
  startAt: date,
  endAt: optDate,
  guests: int.min(0).default(0),
  trainer: bool.default(false),
  room: optStr,
  note: optStr,
  status: str.default("Pending"),
});

const booking = (kind: string, prefix: string): ResourceDef => ({
  model: "amenityBooking",
  prefix,
  where: { kind },
  defaults: { kind },
  schema: bookingSchema,
  include: { resident: { include: { unit: true } }, unit: true },
  orderBy: { startAt: "desc" },
  label: (r) => r.code,
  toData: async (input, tx) => {
    if (input.residentId && !input.unitId) {
      const resident = await tx.resident.findUnique({ where: { id: input.residentId } });
      if (resident?.unitId) input.unitId = resident.unitId;
    }
    if (input.startAt && input.endAt && input.endAt <= input.startAt) {
      throw new HttpError(400, "End time must be after start time");
    }
    return input;
  },
  serialize: (r: Row) => {
    const session = r.endAt ? `${tm(r.startAt)} - ${tm(r.endAt)}` : tm(r.startAt);
    return {
      code: r.code,
      resident: r.resident?.name ?? "-",
      organizer: r.resident?.name ?? "-",
      unit: r.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-",
      date: d(r.startAt),
      session,
      datetime: `${d(r.startAt)} ${session}`,
      eventDate: dt(r.startAt),
      guests: kind === "POOL" ? `${r.guests} Guests` : r.guests,
      trainer: r.trainer ? "Yes" : "No",
      room: r.room ?? "-",
      note: r.note ?? "",
      status: r.status,
    };
  },
  afterWrite: async (tx, record, before) => {
    if (!record) return;
    if (!before) {
      await queueBookingEmails(tx, record.id);
      return;
    }
    if (record.status === before.status) return;
    if (!["Confirmed", "Approved", "Rejected", "Unavailable", "Cancelled"].includes(record.status)) return;
    const residentIds = new Set<string>();
    if (record.residentId) residentIds.add(String(record.residentId));
    if (!residentIds.size && record.unitId) {
      const unitResidents = await tx.resident.findMany({
        where: { unitId: record.unitId, status: "Active" },
        select: { id: true },
      });
      for (const r of unitResidents) residentIds.add(r.id);
    }
    if (!residentIds.size) return;

    const copy = formatBookingNotificationCopy({
      id: String(record.id),
      code: String(record.code),
      kind: String(record.kind),
      room: record.room ?? null,
      startAt: new Date(record.startAt),
      endAt: record.endAt ? new Date(record.endAt) : null,
      guests: Number(record.guests ?? 0),
      note: record.note ?? null,
      status: String(record.status),
    });
    const notificationId = `bk-${record.id}-${record.status}`;
    const targets = [...residentIds];
    void (async () => {
      const seenTokens = new Set<string>();
      for (const residentId of targets) {
        const token = await getResidentFcmToken(residentId);
        if (!token || seenTokens.has(token)) continue;
        seenTokens.add(token);
        sendPushToResident({
          residentId,
          title: copy.title,
          body: copy.message,
          data: {
            type: "BOOKING_STATUS_UPDATED",
            recipientRole: "resident",
            notificationId,
            bookingId: String(record.id),
            status: String(record.status),
          },
        }).catch((err) => console.error("[PushNotification] Resident booking push failed:", err));
      }
    })();
  },
});

export const amenityResources: Record<string, ResourceDef> = {
  amenities: {
    model: "amenity",
    prefix: "AM",
    schema: z.object({
      title: str,
      description: optStr,
      image: optStr,
      location: optStr,
      type: str.default("Indoor"),
      rules: z.array(z.string()).default([]),
      status: str.default("Open"),
      capacity: optInt,
      schedule: optStr,
      icon: str.default("building"),
      color: str.default("blue"),
    }),
    orderBy: { title: "asc" },
    label: (r) => r.title,
    serialize: (r) => ({
      code: r.code,
      title: r.title,
      description: r.description ?? "",
      image: r.image || null,
      location: r.location ?? "-",
      type: r.type,
      rules: r.rules ?? [],
      status: r.status,
      capacity: r.capacity != null ? `${r.capacity} people` : "-",
      schedule: r.schedule ?? "-",
      icon: r.icon,
      color: r.color,
    }),
  },
  "gym-bookings": booking("GYM", "GB"),
  "pool-bookings": booking("POOL", "PB"),
  "meeting-bookings": booking("MEETING", "MR"),
  "bbq-bookings": booking("BBQ", "BQ"),
  "event-bookings": booking("EVENT", "EH"),
};
