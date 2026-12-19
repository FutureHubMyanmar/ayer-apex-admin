import type { Prisma, PrismaClient } from "@prisma/client";
import { formatAppTime } from "@/lib/date-time";
import { activeManagers, deliverEmail, dueEmail } from "./email-delivery";
import { money, type FormatCtx } from "./format";
import { invoiceTemplate } from "./invoice-email-template";
import { paymentMethodLabel } from "./portal-payment";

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
  invoice: { select: { id: true, code: true, amount: true, issueDate: true, dueDate: true, unitId: true,
    items: { select: { description: true, quantity: true, unitPrice: true, sourceKey: true } },
    unit: { select: { unitNumber: true } } } },
  payment: { select: {
    code: true, amount: true, resident: { select: { name: true } },
    paymentMethod: { select: { name: true, code: true } },
  } },
} satisfies Prisma.InvoiceEmailDeliverySelect;

type PaidInvoice = Prisma.InvoiceEmailDeliveryGetPayload<{ select: typeof select }> & {
  readings?: Map<string, string>;
};

export function invoiceMessage({ invoice, payment, createdAt, readings }: PaidInvoice, base: string, ctx: FormatCtx) {
  const demo = payment.paymentMethod?.code === "DEMO-PORTAL";
  return invoiceTemplate({
    demo, code: invoice.code,
    url: new URL("/dashboard/billing/invoice/" + encodeURIComponent(invoice.id), base),
    unit: invoice.unit?.unitNumber ?? "—",
    resident: payment.resident?.name ?? "—",
    issued: formatAppTime(invoice.issueDate, "DD MMM YYYY"),
    due: formatAppTime(invoice.dueDate, "DD MMM YYYY"),
    items: invoice.items.map(item => ({
      name: item.description,
      reading: item.sourceKey ? readings?.get(item.sourceKey) : undefined,
      quantity: item.quantity,
      price: money(item.unitPrice, ctx),
      amount: money(item.unitPrice.times(item.quantity), ctx),
    })),
    total: money(invoice.amount, ctx),
    payment: [
      ["Payment ID", payment.code],
      ["Final payment", money(payment.amount, ctx)],
      ["Payment method", paymentMethodLabel(payment.paymentMethod) ?? "—"],
      ["Paid (Myanmar time)", formatAppTime(createdAt, "DD MMM YYYY, hh:mm A")],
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
      if (!record) return { email: undefined, record };
      const { items, unitId } = record.invoice;
      const ids = items.flatMap(({ sourceKey }) =>
        sourceKey?.startsWith("utilityBill:") ? [sourceKey.slice("utilityBill:".length)] : []);
      const readings = new Map<string, string>();
      if (unitId && ids.length) {
        const bills = await db.utilityBill.findMany({
          where: { id: { in: ids }, unitId },
          select: { id: true, reading: true, type: { select: { unit: true } } },
        });
        for (const bill of bills) {
          if (bill.reading != null) readings.set("utilityBill:" + bill.id, (bill.reading + " " + (bill.type?.unit ?? "")).trim());
        }
      }
      return { email: record.user.email, record: { ...record, readings } };
    },
    send,
  );
}
