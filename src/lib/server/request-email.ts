import type { Prisma, PrismaClient } from "@prisma/client";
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
  id: string; code: string; category: string; priority: string;
  unit: { unitNumber: string } | null;
};

export function requestMessage(request: RequestInfo, base: string) {
  const url = new URL("/dashboard/maintenance/" + encodeURIComponent(request.id), base);
  if (!["https:", "http:"].includes(url.protocol)) throw new Error("Invalid dashboard URL");
  const fields = [
    ["Request", request.code], ["Unit", request.unit?.unitNumber ?? "Common area"],
    ["Category", request.category], ["Priority", request.priority],
  ];
  const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  return {
    subject: `[Ayer Apex] New service request – ${request.code}`,
    text: ["New service request", ...fields.map(([k, v]) => k + ": " + v), "View request: " + url.href].join("\n"),
    html: `<div style="font-family:Arial,sans-serif;color:#1a1c1c">
      <h2 style="color:#b0163f">New service request</h2>
      ${fields.map(([k, v]) => `<p><strong>${k}:</strong> ${escape(v)}</p>`).join("")}
      <a href="${escape(url.href)}" style="color:#b0163f">View request in Ayer Apex</a>
    </div>`,
  };
}

type Sender = (email: string, request: RequestInfo) => Promise<void>;
const maxAttempts = 5;

export async function deliverRequestEmail(db: PrismaClient, send: Sender) {
  const queue = db.requestEmailDelivery;
  const now = new Date();
  const job = await queue.findFirst({
    where: { status: { in: ["PENDING", "RETRY", "PROCESSING"] }, nextAttemptAt: { lte: now } },
    orderBy: { nextAttemptAt: "asc" },
  });
  if (!job) return false;
  const { requestId, userId, attempts } = job;
  // Compare-and-set the attempt number so multiple workers cannot claim the same job.
  const claim = await queue.updateMany({
    where: { requestId, userId, status: job.status, attempts, nextAttemptAt: { lte: now } },
    data: { status: "PROCESSING", attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + 120000) },
  });
  if (!claim.count) return false;
  const where = { requestId, userId, status: "PROCESSING", attempts: attempts + 1 };
  const user = await db.user.findFirst({ where: { ...recipients, id: userId }, select: { email: true } });
  const request = await db.maintenanceRequest.findUnique({
    where: { id: requestId },
    select: { id: true, code: true, category: true, priority: true, unit: { select: { unitNumber: true } } },
  });
  if (!user || !request || !z.string().email().safeParse(user.email).success) {
    await queue.updateMany({ where, data: { status: "SKIPPED" } });
    return true;
  }
  try {
    if (attempts >= maxAttempts) throw new Error("Attempt limit reached");
    await send(user.email, request);
  } catch {
    const status = attempts + 1 >= maxAttempts ? "FAILED" : "RETRY";
    console.error("[RequestEmail] SMTP delivery", status);
    await queue.updateMany({ where, data: { status, nextAttemptAt: new Date(Date.now() + 30000 * 2 ** attempts) } });
    return true;
  }
  await queue.updateMany({ where, data: { status: "SENT", sentAt: new Date() } });
  return true;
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
  const send: Sender = async (email, request) => {
    await transport.sendMail({
      from: { name: "Ayer Apex", address: user }, to: { name: "", address: email },
      ...requestMessage(request, base),
    });
  };
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      for (let i = 0; i < 10; i++) if (!await deliverRequestEmail(db, send)) break;
    } catch { console.error("[RequestEmail] Queue unavailable"); }
    finally { busy = false; }
  }, 3000);
  timer.unref();
  return () => clearInterval(timer);
}
