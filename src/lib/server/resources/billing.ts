import { applyMasterType, customValuesSchema, displayCustomValues } from "../master-transaction-type";
import {publishedServiceTypes} from "../utility-module-partition";
import { queueInvoiceEmails } from "@/lib/server/invoice-email";
import { z } from "zod";
import { appDayjs as dayjs } from "@/lib/date-time";
import { str, optStr, ref, date, optDate, money, int, optNum } from "@/lib/server/zod";
import { money as fmtMoney, d, num } from "@/lib/server/format";
import type { ResourceDef, Row, Tx } from "./types";
import { nextCode, PAYMENT_CODE_PREFIX } from "@/lib/server/codes";
import { checkSources, markSources, matchesMonth, requireStandaloneBill } from "../invoice-bills";
import { HttpError } from "../session";
import { billUnitError } from "@/lib/bill-unit";
import { paymentMethodLabel, portalCode, portalReference } from "../portal-payment";
import { getResidentFcmToken, sendPushToResident } from "@/lib/server/push-notification";

const invoiceItem = z.object({
  sourceKey: str.optional(),
  description: str,
  quantity: int.min(1).default(1),
  unitPrice: money,
});

/** Shows Unpaid invoices whose due date has passed as Overdue. */
export const effectiveStatus = (status: string, dueDate?: Date | null) =>
  status === "Unpaid" && dueDate && d(dueDate) < d(new Date()) ? "Overdue" : status;

/** Recomputes an invoice's status from its completed payments. */
export async function syncInvoiceStatus(tx: Tx, invoiceId?: string | null) {
  if (!invoiceId) return;
  const invoice = await tx.invoice.findUnique({ where: { id: invoiceId }, include: { items: { select: { sourceKey: true } } } });
  if (!invoice || invoice.status === "Cancelled") return;
  const paid = await tx.payment.aggregate({ where: { invoiceId, status: "Completed" }, _sum: { amount: true } });
  const status = num(paid._sum.amount) >= num(invoice.amount) && num(invoice.amount) > 0 ? "Paid" : "Unpaid";
  if (status === invoice.status) return;
  await tx.invoice.update({ where: { id: invoiceId }, data: { status } });
  await markSources(tx, invoice.items ?? [], status === "Paid");
  return status;
}

/** Maintenance fees and utility bills are paid in one go: Paid once a completed payment covers them. */
async function syncBillStatus(tx: Tx, model: "maintenanceFee" | "utilityBill", id?: string | null) {
  if (!id) return;
  const bill = await (tx as any)[model].findUnique({ where: { id } });
  if (!bill || bill.status === "Cancelled") return;
  const paid = await tx.payment.aggregate({ where: { [`${model}Id`]: id, status: "Completed" }, _sum: { amount: true } });
  const status = num(paid._sum.amount) >= num(bill.amount) && num(bill.amount) > 0 ? "Paid" : "Unpaid";
  if (status !== bill.status) await (tx as any)[model].update({ where: { id }, data: { status } });
}

export async function notifyResidentBillCreated(
  tx: Tx,
  kind: "invoice" | "maintenance" | "utility",
  record: Row | null,
) {
  if (!record || record.status === "Cancelled" || record.status === "Paid") return;
  const residentIds = new Set<string>();
  if (record.residentId) residentIds.add(String(record.residentId));
  if (record.unitId) {
    const unitResidents = await tx.resident.findMany({
      where: { unitId: record.unitId, status: "Active" },
      select: { id: true },
    });
    for (const r of unitResidents) residentIds.add(r.id);
  }
  if (!residentIds.size) return;

  let utilityTypeName = "";
  if (kind === "utility" && record.typeId) {
    const ut = await tx.utilityBillType.findUnique({ where: { id: record.typeId }, select: { name: true } });
    utilityTypeName = ut?.name?.trim() ?? "";
  }

  // CRUD loads the resource registry, including this module.
  const { getFormatCtx } = await import("../crud");
  const ctx = await getFormatCtx();
  const amountText = fmtMoney(record.amount, ctx);
  const dueText = d(record.dueDate);
  const notificationId = `bill-${kind}-${record.id}`;
  const title =
    kind === "invoice"
      ? `New Invoice (${record.code})`
      : kind === "maintenance"
        ? `New Maintenance Fee (${record.code})`
        : `New ${utilityTypeName ? `${utilityTypeName} ` : "Utility "}Bill (${record.code})`;
  const body =
    kind === "invoice"
      ? `A new invoice ${record.code} for ${amountText} is due on ${dueText}.`
      : kind === "maintenance"
        ? `Your maintenance fee ${record.code} for ${record.month} (${amountText}) is due on ${dueText}.`
        : `Your ${utilityTypeName ? `${utilityTypeName.toLowerCase()} ` : "utility "}bill ${record.code} for ${record.month} (${amountText}) is due on ${dueText}.`;

  const targets = [...residentIds];
  void (async () => {
    const seenTokens = new Set<string>();
    for (const residentId of targets) {
      const token = await getResidentFcmToken(residentId);
      if (!token || seenTokens.has(token)) continue;
      seenTokens.add(token);
      sendPushToResident({
        residentId,
        title,
        body,
        data: {
          type: "BILL_CREATED",
          recipientRole: "resident",
          notificationId,
          billKind: kind,
          billId: String(record.id),
          billCode: String(record.code),
        },
      }).catch((err) => console.error(`[PushNotification] Resident ${kind} bill push failed:`, err));
    }
  })();
}

async function requireBillableUnit(tx: Tx, unitId?: string | null, field: "unitId" | "invoiceId" = "unitId") {
  const unit = unitId && await tx.unit.findUnique({
    where: { id: unitId },
    select: { status: true, residents: { where: { status: "Active" }, select: { id: true }, take: 1 } },
  });
  const error = unit ? billUnitError(unit.status, unit.residents.length > 0)
    : field === "invoiceId" ? "Select an invoice linked to a valid unit." : "Select a valid unit.";
  if (error) throw new HttpError(400, error, { fieldErrors: { [field]: [error] } });
}

const utilityBill: ResourceDef = {
  model: "utilityBill",
  prefix: "UTL",
  schema: z.object({
    typeId: ref,
    unitId: ref,
    reading: optNum,
    amount: money,
    month: str,
    dueDate: date,
    status: str.default("Unpaid"),
  }),
  include: { type: true, unit: { include: { residents: { where: { status: "Active" }, take: 1 } } } },
  orderBy: { dueDate: "desc" },
  label: (r) => r.code,
  toData: async (input, tx, existing) => {
    await requireBillableUnit(tx, input.unitId === undefined ? existing?.unitId : input.unitId);
    if(input.typeId && await tx.utilityBillType.count({where:{id:input.typeId,name:{in:await publishedServiceTypes(tx),mode:"insensitive"}}}))
      throw new HttpError(400,"Use the Internet or Entertainment billing module for this bill type");
    // Price the bill from the meter reading when no amount was entered
    if (input.typeId && input.reading != null && !input.amount) {
      const type = await tx.utilityBillType.findUnique({ where: { id: input.typeId } });
      if (type) input.amount = num(type.rate) * input.reading;
    }
    return input;
  },
  serialize: (r, ctx) => ({
    code: r.code,
    type: r.type?.name ?? "-",
    unit: r.unit?.unitNumber ?? "-",
    resident: r.unit?.residents?.[0]?.name ?? "-",
    linkedResidentId: r.unit?.residents?.[0]?.id,
    reading: r.reading != null ? `${r.reading} ${r.type?.unit ?? ""}`.trim() : "-",
    amount: fmtMoney(r.amount, ctx),
    month: r.month,
    dueDate: d(r.dueDate),
    status: effectiveStatus(r.status, r.dueDate),
  }),
  afterWrite: async (tx, record, before) => {
    if (!before) await notifyResidentBillCreated(tx, "utility", record);
  },
};

// Keep one payable record for invoices, resident notifications and direct payments.
function serviceBill(name: "Internet" | "Entertainment", prefix: string): ResourceDef {
  const type = { name: { equals: name, mode: "insensitive" as const } };
  return {
    ...utilityBill,
    prefix,
    where: { type },
    schema: z.object({
      unitId: str,
      amount: money.positive(),
      month: str.refine(value => {
        const year = value.match(/\b\d{4}\b/)?.[0];
        if (!year) return false;
        const jan = dayjs(year + "-01-01");
        return Array.from({ length: 12 }, (_, i) => jan.add(i, "month")).some(month => matchesMonth(value, month));
      }, "Enter a billing month such as 2026-12 or December 2026"),
      dueDate: date,
      status: z.enum(["Unpaid", "Paid", "Overdue", "Cancelled"]).default("Unpaid"),
    }),
    async toData(input, tx, existing) {
      await requireBillableUnit(tx, input.unitId ?? existing?.unitId);
      if (existing) return input;
      const billType = await tx.utilityBillType.findFirst({ where: type }) ??
        await tx.utilityBillType.upsert({
          where: { name },
          create: { name, code: await nextCode(tx, "UBT"), unit: "month" },
          update: {},
        });
      if (billType.status !== "Active") throw new HttpError(400, name + " is inactive in Utility Bill Types.");
      return { ...input, typeId: billType.id };
    },
  };
}

export const billingResources: Record<string, ResourceDef> = {
  invoices: {
    model: "invoice",
    prefix: "INV-{YEAR}",
    schema: z.object({
      unitId: ref,
      residentId: ref,
      issueDate: date.default(() => new Date()),
      dueDate: date,
      status: z.preprocess((value) => value ?? undefined, str.default("Unpaid")),
      note: optStr,
      items: z.array(invoiceItem).min(1, "Add at least one line item"),
    }),
    include: {
      unit: { include: { residents: { where: { status: "Active" }, take: 1 } } },
      resident: true,
      items: true,
      payments: { where: { status: "Completed" } },
    },
    orderBy: { issueDate: "desc" },
    label: (r) => `${r.code}${r.unit ? ` (${r.unit.unitNumber})` : ""}`,
    toData: async (input, tx, existing) => {
      const { items, ...rest } = input;
      const old = existing ? await tx.invoiceItem.findMany({ where: { invoiceId: existing.id, sourceKey: { not: null } } }) : [];
      if (old.length) {
        if (rest.unitId !== undefined && rest.unitId !== existing?.unitId ||
            rest.residentId !== undefined && rest.residentId !== existing?.residentId) {
          throw new HttpError(409, "An invoice with linked bills must stay with its original unit and resident.");
        }
        if (existing?.status === "Cancelled" && rest.status && rest.status !== "Cancelled") {
          throw new HttpError(409, "Create a new invoice to reload the outstanding bills.");
        }
        if (existing?.status === "Paid" && (items && old.some(line => !items.some((i: any) => i.sourceKey === line.sourceKey)) || rest.status && rest.status !== "Paid")) {
          throw new HttpError(409, "Reverse the payment before removing paid bills or changing the status.");
        }
      }
      if (!items) return rest;
      // Default the resident to the unit's active resident
      if (rest.unitId && !rest.residentId) {
        const resident = await tx.resident.findFirst({ where: { unitId: rest.unitId, status: "Active" }, orderBy: { createdAt: "asc" } });
        if (resident) rest.residentId = resident.id;
      }
      const unitId = rest.unitId ?? existing?.unitId;
      if (!existing && rest.residentId && !await tx.resident.findFirst({ where: { id: rest.residentId, unitId, status: "Active" } })) {
        throw new HttpError(400, "Select an active resident of this unit.");
      }
      if (items.some((item: any) => item.sourceKey) && !unitId) throw new HttpError(400, "Select a unit.");
      await checkSources(tx, unitId, rest.residentId, items, existing?.id, rest.issueDate ?? existing?.issueDate);
      const amount = items.reduce((s: number, i: any) => s + i.quantity * i.unitPrice, 0);
      return { ...rest, amount, items: existing ? { deleteMany: {}, create: items } : { create: items } };
    },
    afterWrite: async (tx, record, before) => {
      if (record?.status === "Paid" && before?.status !== "Paid") {
        await markSources(tx, await tx.invoiceItem.findMany({ where: { invoiceId: record.id } }), true);
      }
      if (!before) await notifyResidentBillCreated(tx, "invoice", record);
    },
    serialize: (r, ctx) => {
      const paid = (r.payments ?? []).reduce((s: number, p: any) => s + num(p.amount), 0);
      return {
        code: r.code,
        unit: r.unit?.unitNumber ?? "-",
        resident: r.resident?.name ?? r.unit?.residents?.[0]?.name ?? "-",
        linkedResidentId: r.residentId ?? r.unit?.residents?.[0]?.id,
        amount: fmtMoney(r.amount, ctx),
        paid: fmtMoney(paid, ctx),
        balance: fmtMoney(Math.max(num(r.amount) - paid, 0), ctx),
        date: d(r.issueDate),
        dueDate: d(r.dueDate),
        note: r.note ?? "",
        status: effectiveStatus(r.status, r.dueDate),
        items: (r.items ?? []).map((i: any) => ({
          id: i.id,
          sourceKey: i.sourceKey,
          desc: i.description,
          qty: i.quantity,
          price: fmtMoney(i.unitPrice, ctx),
          total: fmtMoney(num(i.unitPrice) * i.quantity, ctx),
        })),
      };
    },
  },

  "maintenance-fees": {
    model: "maintenanceFee",
    prefix: "MF-{YEAR}",
    schema: z.object({ unitId: ref, amount: money, month: str, dueDate: date, status: str.default("Unpaid") }),
    async toData(input, tx, existing) {
      await requireBillableUnit(tx, input.unitId === undefined ? existing?.unitId : input.unitId);
      return input;
    },
    include: { unit: { include: { residents: { where: { status: "Active" }, take: 1 } } } },
    orderBy: { dueDate: "desc" },
    label: (r) => r.code,
    serialize: (r, ctx) => ({
      code: r.code,
      unit: r.unit?.unitNumber ?? "-",
      resident: r.unit?.residents?.[0]?.name ?? "-",
      linkedResidentId: r.unit?.residents?.[0]?.id,
      amount: fmtMoney(r.amount, ctx),
      month: r.month,
      date: d(r.createdAt),
      dueDate: d(r.dueDate),
      status: effectiveStatus(r.status, r.dueDate),
      items: [{ desc: `Maintenance fee - ${r.month}`, qty: 1, price: fmtMoney(r.amount, ctx), total: fmtMoney(r.amount, ctx) }],
    }),
    afterWrite: async (tx, record, before) => {
      if (!before) await notifyResidentBillCreated(tx, "maintenance", record);
    },
  },

  "utility-bills": utilityBill,
  "internet-bills": serviceBill("Internet", "NET"),
  "entertainment-bills": serviceBill("Entertainment", "ENT"),

  "late-fees": {
    model: "lateFee",
    prefix: "LF",
    schema: z.object({ invoiceId: ref, amount: money, daysLate: int.min(0).optional(), status: str.default("Unpaid") }),
    include: { invoice: { include: { unit: true, resident: true } } },
    orderBy: { createdAt: "desc" },
    label: (r) => r.code,
    toData: async (input, tx, existing) => {
      const invoiceId = input.invoiceId === undefined ? existing?.invoiceId : input.invoiceId;
      const invoice = invoiceId ? await tx.invoice.findUnique({
        where: { id: invoiceId }, select: { unitId: true, dueDate: true },
      }) : null;
      await requireBillableUnit(tx, invoice?.unitId, "invoiceId");
      if (invoice && input.invoiceId && input.daysLate == null) {
        input.daysLate = Math.max(dayjs().diff(invoice.dueDate, "day"), 0);
      }
      return input;
    },
    serialize: (r, ctx) => ({
      code: r.code,
      unit: r.invoice?.unit?.unitNumber ?? "-",
      resident: r.invoice?.resident?.name ?? "-",
      amount: fmtMoney(r.amount, ctx),
      originalInvoice: r.invoice?.code ?? "-",
      linkedUnitId: r.invoice?.unitId,
      linkedResidentId: r.invoice?.residentId,
      daysLate: r.daysLate,
      date: d(r.createdAt),
      status: r.status,
    }),
  },

  payments: {
    model: "payment",
    prefix: PAYMENT_CODE_PREFIX,
    schema: z.object({
      invoiceId: ref,
      maintenanceFeeId: ref,
      utilityBillId: ref,
      residentId: ref,
      paymentMethodId: ref,
      paymentTypeId: ref.optional(),
      customValues: customValuesSchema.optional(),
      amount: money,
      date: date.default(() => new Date()),
      reference: optStr,
      note: optStr,
      status: str.default("Completed"),
    }),
    include: {
      invoice: { include: { unit: true, resident: true } },
      maintenanceFee: { include: { unit: true } },
      utilityBill: { include: { unit: true, type: true } },
      resident: { include: { unit: true } },
      paymentType: { select: { name: true } },
      paymentMethod: true,
      receipt: { select: { id: true, name: true } },
    },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    toData: async (input, tx, before) => {
      await applyMasterType(input, tx, "payment", before);
      if (input.maintenanceFeeId) await requireStandaloneBill(tx, "maintenance-fee", input.maintenanceFeeId);
      if (input.utilityBillId) await requireStandaloneBill(tx, "utility-bill", input.utilityBillId);
      if (input.invoiceId && !input.residentId) {
        const invoice = await tx.invoice.findUnique({ where: { id: input.invoiceId } });
        if (invoice?.residentId) input.residentId = invoice.residentId;
      }
      return input;
    },
    serialize: (r, ctx) => ({
      code: r.code,
      invoiceId: r.invoice?.code ?? r.maintenanceFee?.code ?? r.utilityBill?.code ?? "-",
      linkedUnitId: r.invoice?.unitId ?? r.maintenanceFee?.unitId ?? r.utilityBill?.unitId ?? r.resident?.unitId,
      linkedResidentId: r.residentId ?? r.invoice?.residentId,
      utilityType: r.utilityBill?.type?.name,
      billType: r.invoice ? "Invoice" : r.maintenanceFee ? `Maintenance fee ${r.maintenanceFee.month}` : r.utilityBill ? `${r.utilityBill.type?.name ?? "Utility"} ${r.utilityBill.month}` : "-",
      resident: r.resident?.name ?? r.invoice?.resident?.name ?? "-",
      unit: r.invoice?.unit?.unitNumber ?? r.maintenanceFee?.unit?.unitNumber ?? r.utilityBill?.unit?.unitNumber ?? r.resident?.unit?.unitNumber ?? "-",
      note: r.note ?? "",
      receiptUrl: r.receipt ? `/api/files/${r.receipt.id}` : null,
      fromApp: r.fromMobile,
      paymentType: r.paymentType?.name,
      customFields: displayCustomValues(r.customValues),
      amount: fmtMoney(r.amount, ctx),
      method: paymentMethodLabel(r.paymentMethod) ?? "-",
      simulated: r.paymentMethod?.code === portalCode,
      reference: (r.paymentMethod?.code === portalCode ? portalReference(r.reference) : r.reference) ?? "-",
      date: d(r.date),
      status: r.status,
    }),
    afterWrite: async (tx, record, before) => {
      const transition = await syncInvoiceStatus(tx, record?.invoiceId);
      if (transition === "Paid" && record?.fromMobile && record.status === "Completed") {
        await queueInvoiceEmails(tx, record.invoiceId, record.id);
      }
      if (before?.invoiceId && before.invoiceId !== record?.invoiceId) await syncInvoiceStatus(tx, before.invoiceId);
      await syncBillStatus(tx, "maintenanceFee", record?.maintenanceFeeId);
      if (before?.maintenanceFeeId && before.maintenanceFeeId !== record?.maintenanceFeeId) await syncBillStatus(tx, "maintenanceFee", before.maintenanceFeeId);
      await syncBillStatus(tx, "utilityBill", record?.utilityBillId);
      if (before?.utilityBillId && before.utilityBillId !== record?.utilityBillId) await syncBillStatus(tx, "utilityBill", before.utilityBillId);
    },
  },

  refunds: {
    model: "refund",
    prefix: "REF",
    schema: z.object({ unitId: ref, residentId: ref, amount: money, reason: str, date: date.default(() => new Date()), status: str.default("Pending") }),
    include: { unit: true, resident: true },
    orderBy: { date: "desc" },
    label: (r) => r.code,
    serialize: (r, ctx) => ({
      code: r.code,
      unit: r.unit?.unitNumber ?? "-",
      resident: r.resident?.name ?? "-",
      amount: fmtMoney(r.amount, ctx),
      reason: r.reason,
      date: d(r.date),
      status: r.status,
    }),
  },

  expenses: {
    model: "expense",
    prefix: "EXP",
    schema: z.object({
      category: str,
      description: str,
      vendor: optStr,
      amount: money,
      date: date.default(() => new Date()),
      status: str.default("Pending"),
    }),
    orderBy: { date: "desc" },
    label: (r) => r.code,
    serialize: (r, ctx) => ({
      code: r.code,
      category: r.category,
      description: r.description,
      vendor: r.vendor ?? "-",
      amount: fmtMoney(r.amount, ctx),
      date: d(r.date),
      status: r.status,
    }),
  },

  "financial-reports": {
    model: "financialReport",
    prefix: "REP",
    schema: z.object({
      name: str,
      type: str,
      periodStart: optDate,
      periodEnd: optDate,
      status: str.default("Draft"),
    }),
    stampUser: "generatedBy",
    orderBy: { date: "desc" },
    label: (r) => r.name,
    toData: async (input, tx,_existing,session) => {
      // Snapshot the figures for the period so the report stays stable over time
      if (input.periodStart || input.periodEnd) {
        const range = {
          gte: input.periodStart ?? new Date(0),
          lte: input.periodEnd ?? new Date(),
        };
        if(!session) throw new HttpError(401,"An authenticated report author is required");
        const {reportModuleWhere}=await import("../native-modules");
        const [invoiceScope,paymentScope,expenseScope,refundScope]=await Promise.all([
          reportModuleWhere("invoices",session,["amount","issue-date"]),reportModuleWhere("payments",session,["amount","date"]),reportModuleWhere("expenses",session,["amount","date"]),reportModuleWhere("refunds",session,["amount","date"])
        ]);
        const [invoiced, collected, expenses, refunds] = await Promise.all([
          tx.invoice.aggregate({ where: { ...invoiceScope,issueDate: range, status: { not: "Cancelled" } }, _sum: { amount: true } }),
          tx.payment.aggregate({ where: { ...paymentScope,date: range, status: "Completed" }, _sum: { amount: true } }),
          tx.expense.aggregate({ where: { ...expenseScope,date: range, status: { not: "Cancelled" } }, _sum: { amount: true } }),
          tx.refund.aggregate({ where: { ...refundScope,date: range, status: "Completed" }, _sum: { amount: true } }),
        ]);
        input.summary = {
          invoiced: num(invoiced._sum.amount),
          collected: num(collected._sum.amount),
          expenses: num(expenses._sum.amount),
          refunds: num(refunds._sum.amount),
          net: num(collected._sum.amount) - num(expenses._sum.amount) - num(refunds._sum.amount),
        };
      }
      return input;
    },
    serialize: (r, ctx) => ({
      code: r.code,
      name: r.name,
      type: r.type,
      generatedBy: r.generatedBy,
      period: r.periodStart || r.periodEnd ? `${d(r.periodStart)} → ${d(r.periodEnd)}` : "-",
      date: d(r.date),
      status: r.status,
      summary: r.summary
        ? Object.fromEntries(Object.entries(r.summary as Record<string, number>).map(([k, v]) => [k, fmtMoney(v, ctx)]))
        : null,
    }),
  },
};

