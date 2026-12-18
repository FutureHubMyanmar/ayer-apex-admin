import type { Notice, Prisma } from "@prisma/client";
import { appDayjs } from "@/lib/date-time";
import { prisma } from "@/lib/prisma";
import { sendPushToResident } from "./push-notification";

type NoticeStatus = Pick<Notice, "status" | "expiresAt">;
type ResidentAudience = {
  residentType: { name: string } | null;
  unit: { building: { name: string; code: string } | null } | null;
};

export function noticeIsActive(notice: NoticeStatus, now = new Date()) {
  const { status, expiresAt } = notice;
  return status === "Active" && (!expiresAt || expiresAt >= now ||
    +expiresAt === +appDayjs(now).startOf("day").toDate());
}

export function residentNoticeAudiences(resident: ResidentAudience) {
  const audiences = ["All Residents"];
  const type = resident.residentType?.name;
  if (type === "Owner" || type === "Tenant") audiences.push(type + "s");

  const building = resident.unit?.building;
  if (building) {
    const name = building.name.replace(/^Building\s+/i, "");
    audiences.push(`Building ${name}`, `Building ${building.code}`);
    const section = /^(?:Tower|Building)\s+([A-Z0-9]+)(?:\s*[-–—]|$)/i.exec(building.name);
    if (section) audiences.push(`Building ${section[1]}`);
  }
  return audiences;
}

export function residentNoticeWhere(resident: ResidentAudience, now: Date): Prisma.NoticeWhereInput {
  return {
    status: "Active",
    audience: { in: residentNoticeAudiences(resident), mode: "insensitive" },
    OR: [{ expiresAt: null }, { expiresAt: { gte: now } }, { expiresAt: appDayjs(now).startOf("day").toDate() }],
  };
}

export const residentNoticeId = (id: string) => `ntc-${id}`;

export async function pushPublishedNotice(
  notice: Pick<Notice, "id" | "audience" | "status" | "expiresAt">,
  before: NoticeStatus | null,
  send = sendPushToResident,
) {
  const now = new Date();
  if (!noticeIsActive(notice, now) || (before && noticeIsActive(before, now))) return;
  const audience = notice.audience.toLowerCase();
  if (!["all residents", "owners", "tenants"].includes(audience) && !audience.startsWith("building ")) return;

  try {
    const prefix = "resident_fcm_";
    const registrations = await prisma.setting.findMany({
      where: { key: { startsWith: prefix } },
      select: { key: true },
    });
    if (!registrations.length) return;
    const residents = await prisma.resident.findMany({
      where: { status: "Active", appPassword: { not: null }, id: { in: registrations.map(({ key }) => key.slice(prefix.length)) } },
      select: { id: true, residentType: { select: { name: true } }, unit: { select: { building: { select: { name: true, code: true } } } } },
    });
    const recipients = residents.filter((resident) =>
      residentNoticeAudiences(resident).some((label) => label.toLowerCase() === audience));
    for (let offset = 0; offset < recipients.length; offset += 12) {
      await Promise.allSettled(recipients.slice(offset, offset + 12).map(({ id }) => send({
        residentId: id,
        title: "New building notice",
        body: "Open the app to read the notice from management.",
        data: { type: "NOTICE_PUBLISHED", recipientRole: "resident", recipientId: id, notificationId: residentNoticeId(notice.id) },
      })));
    }
  } catch (error) {
    console.error("[NoticePush] Delivery could not start", error);
  }
}
