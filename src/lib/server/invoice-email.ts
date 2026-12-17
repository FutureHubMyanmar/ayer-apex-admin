import type { Prisma, PrismaClient } from "@prisma/client";
import { formatAppTime } from "@/lib/date-time";
import { activeManagers, deliverEmail, dueEmail } from "./email-delivery";
import { money, type FormatCtx } from "./format";
import { managementEmail } from "./management-email";

export async function queueInvoiceEmails(tx: Prisma.TransactionClient, invoiceId: string, paymentId: string) {
  if (process.env.EMAIL_ENABLED !== "true") return;
  const users = await tx.user.findMany({ where: activeManagers, select: { id: true } });
  if (!users.length) {
    console.warn("[InvoiceEmail] No active Managers");
    return;
  }
  await tx.invoiceEmailDelivery.createMany({
    data: users.map(({ id: userId }) => ({ invoiceId, paymentId, userId })),
    skipDuplicates: true,
  });
}

const select = {
  createdAt: true,
  invoice: { select: { id: true, code: true, amount: true, unit: { select: { unitNumber: true } } } },
  payment: { select: {
    code: true, amount: true, resident: { select: { name: true } },
    paymentMethod: { select: { name: true, code: true } },
  } },
} satisfies Prisma.InvoiceEmailDeliverySelect;

type PaidInvoice = Prisma.InvoiceEmailDeliveryGetPayload<{ select: typeof select }>;

export function invoiceMessage({ invoice, payment, createdAt }: PaidInvoice, base: string, ctx: FormatCtx) {
  const demo = payment.paymentMethod?.code === "DEMO-PORTAL";
  return managementEmail({
    title: demo ? "Demo invoice payment" : "Invoice paid",
    code: invoice.code,
    item: "invoice",
    url: new URL("/dashboard/billing/invoice/" + encodeURIComponent(invoice.id), base),
    intro: demo ? "This is a simulated payment. No money was transferred."
      : "A mobile payment has settled the outstanding balance on this invoice.",
    fields: [
      ["Invoice ID", invoice.code],
      ["Unit number", invoice.unit?.unitNumber ?? "—"],
      ["Resident", payment.resident?.name ?? "—"],
      ["Invoice total", money(invoice.amount, ctx)],
      ["Payment ID", payment.code],
      ["Final payment", money(payment.amount, ctx)],
      ["Payment method", payment.paymentMethod?.name ?? "—"],
      ["Paid (Myanmar time)", formatAppTime(createdAt, "DD MMM YYYY, hh:mm A")],
      ["Status", demo ? "Paid (demo)" : "Paid"],
    ],
  });
}

export async function deliverInvoiceEmail(db: PrismaClient, send: (email: string, record: PaidInvoice) => Promise<void>) {
  const queue = db.invoiceEmailDelivery;
  const job = await queue.findFirst(dueEmail(new Date()));
  if (!job) return false;
  const { invoiceId, userId, paymentId } = job;
  return deliverEmail<PaidInvoice>(job,
    ({ where, data }) => queue.updateMany({ where: { invoiceId, userId, ...where }, data }),
    async () => {
      // Recheck the recipient and payment in case either changed while SMTP was unavailable.
      const record = await queue.findFirst({
        where: {
          invoiceId, userId, paymentId, user: { is: activeManagers },
          invoice: { status: "Paid" }, payment: { invoiceId, fromMobile: true, status: "Completed" },
        },
        select: { ...select, user: { select: { email: true } } },
      });
      return { email: record?.user.email, record };
    },
    send,
  );
}
