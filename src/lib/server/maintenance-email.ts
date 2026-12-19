import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { nextCode } from "./codes";
import { deliverEmail, dueEmail } from "./email-delivery";
import { maintenanceMessage } from "./maintenance-email-template";

const activeRole = { status: "Active", permissions: { array_contains: ["maintenance"] } };
// Keep these jobs out of the generic request worker, including during retries and lease recovery.
const maintenanceStatus = (status: string) => "MAINTENANCE_" + status;

export async function notifyMaintenanceSubmitted(
  tx: Prisma.TransactionClient, request: { id: string; code: string; category: string }, unit?: string,
) {
  const now = new Date();
  const title = "New service request " + request.code;
  const message = `A resident${unit ? " of Unit #" + unit : ""} submitted a ${request.category.toLowerCase()} request.`;
  const [users, managerStaff] = await Promise.all([
    tx.user.findMany({
      where: { status: "Active", role: { is: { ...activeRole, name: { in: ["Super Admin", "Admin", "Manager"] } } } },
      select: { id: true, role: { select: { name: true } } },
    }),
    tx.staff.findMany({
      where: {
        status: "Active",
        OR: [
          { staffType: { is: { status: "Active", name: { contains: "manager", mode: "insensitive" } } } },
          { position: { contains: "manager", mode: "insensitive" } },
        ],
      },
      select: { id: true },
    }),
  ]);
  for (const user of users) {
    await tx.notification.create({ data: {
      code: await nextCode(tx, "NOT"), userId: user.id, requestId: request.id, type: "REQUEST_SUBMITTED",
      title, message, createdAt: now,
    } });
  }
  for (const person of managerStaff) {
    await tx.notification.create({ data: {
      code: await nextCode(tx, "NOT"), staffId: person.id, requestId: request.id, type: "REQUEST_SUBMITTED",
      title, message, createdAt: now,
    } });
    await tx.pushDelivery.create({ data: {
      staffId: person.id, title, body: message,
      data: { type: "REQUEST_SUBMITTED", requestId: request.id, requestCode: request.code, category: request.category },
    } });
  }
  if (process.env.EMAIL_ENABLED !== "true") return;
  const managers = users.filter(user => user.role?.name === "Manager");
  if (!managers.length) return;
  await tx.requestEmailDelivery.createMany({
    data: managers.map(({ id }) => ({ requestId: request.id, userId: id, status: maintenanceStatus("PENDING") })),
    skipDuplicates: true,
  });
}

type Sender = (email: string, request: Parameters<typeof maintenanceMessage>[0]) => Promise<void>;

export async function deliverMaintenanceEmail(db: PrismaClient, send: Sender) {
  const queue = db.requestEmailDelivery;
  const due = dueEmail(new Date());
  const job = await queue.findFirst({
    ...due, where: { ...due.where, status: { in: due.where.status.in.map(maintenanceStatus) } },
  });
  if (!job) return false;
  const { requestId, userId } = job;
  return deliverEmail({ ...job, status: job.status.slice("MAINTENANCE_".length) },
    ({ where, data }) => queue.updateMany({
      where: { ...where, requestId, userId, status: maintenanceStatus(where.status) },
      data: { ...data, status: data.status === "PROCESSING" || data.status === "RETRY"
        ? maintenanceStatus(data.status) : data.status },
    }),
    async () => {
      const user = await db.user.findFirst({
        where: { id: userId, status: "Active", role: { is: { ...activeRole, name: "Manager" } } },
        select: { email: true },
      });
      const record = await db.maintenanceRequest.findUnique({
        where: { id: requestId },
        select: { id: true, code: true, category: true, description: true, createdAt: true, status: true,
          unit: { select: { unitNumber: true } } },
      });
      return { email: user?.email, record };
    }, send);
}

export async function startMaintenanceEmailWorker(db: PrismaClient) {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s/g, "");
  const base = process.env.NEXTAUTH_URL;
  if (!user || !pass || !base || !z.string().email().safeParse(user).success || !/^https?:\/\//.test(base)) return;
  const { createTransport } = await import("nodemailer");
  const transport = createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 30000,
  });
  const send: Sender = async (email, request) => {
    await transport.sendMail({
      from: { name: "Ayer Apex (No Reply)", address: user }, to: { name: "", address: email },
      attachDataUrls: true, ...maintenanceMessage(request, base),
    });
  };
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      for (let i = 0; i < 10; i++) {
        if (!await deliverMaintenanceEmail(db, send)) break;
      }
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "EAUTH") {
        clearInterval(timer);
        console.error("[MaintenanceEmail] SMTP authentication failed. Check credentials and restart.");
      } else console.error("[MaintenanceEmail] Queue unavailable");
    } finally { busy = false; }
  }, 3000);
  timer.unref();
  return () => clearInterval(timer);
}
