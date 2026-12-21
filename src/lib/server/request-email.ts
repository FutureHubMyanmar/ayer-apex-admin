import { formatAppTime } from "@/lib/date-time";
import { managementEmail } from "./management-email";
import type { Prisma, PrismaClient } from "@prisma/client";
import { getFormatCtx } from "./crud";
import { deliverInvoiceEmail, invoiceMessage } from "./invoice-email";
import { bookingMessage, deliverBookingEmail } from "./booking-email";
import { deliverVisitorApprovalEmail, deliverVisitorEmail, visitorApprovalMessage, visitorMessage } from "./visitor-email";
import { deliverEmail, dueEmail } from "./email-delivery";
import { z } from "zod";
import { MANAGER_ROLES } from "./session";

const recipients: Prisma.UserWhereInput = {
  status: "Active",
  role: { is: {
    status: "Active", name: { in: MANAGER_ROLES },
    permissions: { array_contains: ["maintenance"] },
  } },
};

export async function queueRequestEmails(tx: Prisma.TransactionClient, requestId: string) {
  if (process.env.EMAIL_ENABLED !== "true") return;
  const users = await tx.user.findMany({ where: recipients, select: { id: true } });
  if (!users.length) {
    console.warn("[RequestEmail] No eligible management accounts");
    return;
  }
  await tx.requestEmailDelivery.createMany({
    data: users.map(({ id }) => ({ requestId, userId: id })),
    skipDuplicates: true,
  });
}

type RequestInfo = {
  id: string; code: string; category: string; priority: string; description: string; createdAt: Date; status: string;
  unit: { unitNumber: string } | null;
};

export function requestMessage(request: RequestInfo, base: string) {
  const url = new URL("/dashboard/maintenance/" + encodeURIComponent(request.id), base);
  const unit = request.unit?.unitNumber;
  return managementEmail({
    title: "New service request", code: request.code, item: "request", url,
    intro: unit ? "A resident of Unit #" + unit + " has submitted a new service request."
      : "A resident has submitted a new service request for a common area.",
    fields: [
      ["Request ID", request.code], ["Unit number", unit ? "#" + unit : "Common area"],
      ["Category", request.category], ["Priority", request.priority],
      ["Description", request.description],
      ["Submitted (Myanmar time)", formatAppTime(request.createdAt, "DD MMM YYYY, hh:mm A")],
      ["Status", request.status],
    ],
  });
}

type Sender = (email: string, request: RequestInfo) => Promise<void>;

export async function deliverRequestEmail(db: PrismaClient, send: Sender) {
  const queue = db.requestEmailDelivery;
  const job = await queue.findFirst(dueEmail(new Date()));
  if (!job) return false;
  const { requestId, userId } = job;
  return deliverEmail<RequestInfo>(job,
    ({ where, data }) => queue.updateMany({ where: { requestId, userId, ...where }, data }),
    async () => {
      const user = await db.user.findFirst({ where: { ...recipients, id: userId }, select: { email: true } });
      const record = await db.maintenanceRequest.findUnique({
        where: { id: requestId },
        select: { id: true, code: true, category: true, priority: true, description: true, createdAt: true, status: true, unit: { select: { unitNumber: true } } },
      });
      return { email: user?.email, record };
    },
    send,
  );
}

export async function startRequestEmailWorker(db: PrismaClient) {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s/g, "");
  const base = process.env.NEXTAUTH_URL;
  if (!user || !pass || !base || !z.string().email().safeParse(user).success || !/^https?:\/\//.test(base)) {
    console.error("[RequestEmail] Configure SMTP_USER, SMTP_PASS and NEXTAUTH_URL before starting delivery");
    return;
  }
  const { createTransport } = await import("nodemailer");
  const transport = createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 30000,
  });
  const send = async (email: string, message: { subject: string; text: string; html?: string }) => {
    await transport.sendMail({
      from: { name: "Ayer Apex", address: user }, to: { name: "", address: email },
      attachDataUrls: true,
      ...message,
    });
  };
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      for (let i = 0; i < 10; i++) {
        const request = await deliverRequestEmail(db, (email, item) => send(email, requestMessage(item, base)));
        const booking = await deliverBookingEmail(db, (email, item) => send(email, bookingMessage(item, base)));
        const invoice = await deliverInvoiceEmail(db, async (email, item) => send(email, invoiceMessage(item, base, await getFormatCtx())));
        const visitor = await deliverVisitorEmail(db, (email, item) => send(email, visitorMessage(item, base)));
        const approval = await deliverVisitorApprovalEmail(db, (email, item) => send(email, visitorApprovalMessage(item, base)));
        if (!request && !booking && !invoice && !visitor && !approval) break;
      }
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "EAUTH") {
        clearInterval(timer);
        console.error("[Email] SMTP authentication failed. Check SMTP_USER and SMTP_PASS, then restart the worker.");
      } else {
        console.error("[Email] Queue unavailable");
      }
    } finally { busy = false; }
  }, 3000);
  timer.unref();
  return () => clearInterval(timer);
}
