import type { Prisma, PrismaClient } from "@prisma/client";
import { formatAppTime } from "@/lib/date-time";
import { activeManagers, deliverEmail, dueEmail } from "./email-delivery";
import { managementEmail } from "./management-email";

async function visitorRecipients(tx: Prisma.TransactionClient) {
  if (process.env.EMAIL_ENABLED !== "true") return [];
  const users = await tx.user.findMany({ where: activeManagers, select: { id: true } });
  if (!users.length) console.warn("[VisitorEmail] No active Managers");
  return users;
}

export async function queueVisitorApprovalEmails(tx: Prisma.TransactionClient, approvalId: string) {
  const users = await visitorRecipients(tx);
  if (!users.length) return;
  await tx.visitorApprovalEmailDelivery.createMany({
    data: users.map(({ id }) => ({ approvalId, userId: id })),
    skipDuplicates: true,
  });
}

export async function queueVisitorEmails(tx: Prisma.TransactionClient, passId: string) {
  const users = await visitorRecipients(tx);
  if (!users.length) return;
  await tx.visitorEmailDelivery.createMany({
    data: users.map(({ id }) => ({ passId, userId: id })),
    skipDuplicates: true,
  });
}

const approvalSelect = {
  id: true, code: true, visitorName: true, gate: true, purpose: true, requestedAt: true, status: true,
  hostUnit: { select: { unitNumber: true } },
} satisfies Prisma.VisitorApprovalSelect;

type Approval = Prisma.VisitorApprovalGetPayload<{ select: typeof approvalSelect }>;

export function visitorApprovalMessage(approval: Approval, base: string) {
  const url = new URL("/dashboard/visitors/approval/" + encodeURIComponent(approval.id), base);
  return managementEmail({
    title: "New visitor approval request", code: approval.code, item: "visitor request", url,
    intro: "A visitor approval request has been created in the admin portal.",
    fields: [
      ["Request ID", approval.code],
      ["Visitor", approval.visitorName],
      ["Unit number", approval.hostUnit?.unitNumber ?? "—"],
      ["Gate", approval.gate],
      ["Purpose", approval.purpose ?? "—"],
      ["Requested (Myanmar time)", formatAppTime(approval.requestedAt, "DD MMM YYYY, hh:mm A")],
      ["Status", approval.status],
    ],
  });
}

export async function deliverVisitorApprovalEmail(db: PrismaClient, send: (email: string, approval: Approval) => Promise<void>) {
  const queue = db.visitorApprovalEmailDelivery;
  const job = await queue.findFirst(dueEmail(new Date()));
  if (!job) return false;
  const { approvalId, userId } = job;
  return deliverEmail<Approval>(job,
    ({ where, data }) => queue.updateMany({ where: { approvalId, userId, ...where }, data }),
    async () => {
      const user = await db.user.findFirst({ where: { ...activeManagers, id: userId }, select: { email: true } });
      const record = await db.visitorApproval.findUnique({ where: { id: approvalId }, select: approvalSelect });
      return { email: user?.email, record };
    },
    send,
  );
}

const select = {
  id: true, code: true, visitorName: true, purpose: true, validFrom: true, validTo: true, status: true,
  hostUnit: { select: { unitNumber: true } }, invitedByResident: { select: { name: true } },
} satisfies Prisma.VisitorPassSelect;

type Pass = Prisma.VisitorPassGetPayload<{ select: typeof select }>;

export function visitorMessage(pass: Pass, base: string) {
  const url = new URL("/dashboard/visitors/registration/" + encodeURIComponent(pass.id), base);
  return managementEmail({
    title: "New visitor request", code: pass.code, item: "visitor request", url,
    intro: "A resident has created a new visitor invite.",
    fields: [
      ["Pass ID", pass.code],
      ["Visitor", pass.visitorName],
      ["Unit number", pass.hostUnit?.unitNumber ?? "—"],
      ["Resident", pass.invitedByResident?.name ?? "—"],
      ["Purpose", pass.purpose ?? "—"],
      ["Valid from (Myanmar time)", formatAppTime(pass.validFrom, "DD MMM YYYY, hh:mm A")],
      ["Valid until (Myanmar time)", formatAppTime(pass.validTo, "DD MMM YYYY, hh:mm A")],
      ["Status", pass.status],
    ],
  });
}

export async function deliverVisitorEmail(db: PrismaClient, send: (email: string, pass: Pass) => Promise<void>) {
  const queue = db.visitorEmailDelivery;
  const job = await queue.findFirst(dueEmail(new Date()));
  if (!job) return false;
  const { passId, userId } = job;
  return deliverEmail<Pass>(job,
    ({ where, data }) => queue.updateMany({ where: { passId, userId, ...where }, data }),
    async () => {
      const user = await db.user.findFirst({ where: { ...activeManagers, id: userId }, select: { email: true } });
      const record = await db.visitorPass.findUnique({ where: { id: passId }, select });
      return { email: user?.email, record };
    },
    send,
  );
}
