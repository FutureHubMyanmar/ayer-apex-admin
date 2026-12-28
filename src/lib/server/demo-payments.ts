import {visibleResidentInvoices} from "./invoice-source-visibility";
import { mobileModuleWhere,mobileDomainWrite,residentModuleRows,visibleMobileUtilities } from "@/lib/server/native-modules";
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { appISOString } from "@/lib/date-time";
import { Prisma, type DemoPaymentSession } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { nextCode, PAYMENT_CODE_PREFIX } from "./codes";
import { getFormatCtx } from "./crud";
import { money, num } from "./format";
import { type BillKind } from "./mobile-bills";
import { type MobileResident, normalizePhone, requireUnit } from "./mobile-auth";
import { HttpError } from "./session";
import { requireStandaloneBill } from "./invoice-bills";
import { billingResources } from "./resources/billing";
import type { Tx } from "./resources/types";
import { portalCode, portalMethod, portalReference } from "./portal-payment";

// Enabled by default for local development; production must explicitly opt in.
export const demoPaymentsEnabled = () => process.env.DEMO_PAYMENT_PORTAL_ENABLED === "true" ||
  (process.env.NODE_ENV !== "production" && process.env.DEMO_PAYMENT_PORTAL_ENABLED !== "false");

export function requireDemoPayments() {
  if (!demoPaymentsEnabled()) throw new HttpError(404, "Test payment portal is disabled");
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const linkOf = (kind: string, id: string) => kind === "invoice" ? { invoiceId: id } :
  kind === "maintenance-fee" ? { maintenanceFeeId: id } : { utilityBillId: id };

async function billOf(tx: Tx, unitId: string, kind: string, id: string,residentId:string) {
  const resident=await tx.resident.findFirst({where:{id:residentId,status:"Active",unitId}});
  if(!resident) throw new HttpError(404,"Bill not found");
  const paymentIds=await mobileModuleWhere("payments",resident,tx,["amount"]);
  const where={id,unitId,...(paymentIds && {payments:{none:{id:{notIn:paymentIds.in},status:{in:["Completed","Pending"]}}}})};
  const bill = kind === "invoice" ? await tx.invoice.findFirst({ where }) :
    kind === "maintenance-fee" ? await tx.maintenanceFee.findFirst({ where }) :
    await tx.utilityBill.findFirst({ where,include:{type:true} });
  if (!bill) throw new HttpError(404, "Bill not found");
  {
    if (!(kind==="invoice" ? await visibleResidentInvoices(resident,unitId,[bill],tx) : kind==="utility-bill"?await visibleMobileUtilities(resident,[bill],tx):await residentModuleRows("maintenance-fees",resident,[bill],["amount"],tx)).length) throw new HttpError(404,"Bill not found");
  }
  return bill;
}

async function outstanding(tx: Tx, session: Pick<DemoPaymentSession, "unitId" | "kind" | "billId" | "residentId">) {
  const bill = await billOf(tx, session.unitId, session.kind, session.billId,session.residentId);
  await requireStandaloneBill(tx, session.kind, bill.id);
  if (["Paid", "Cancelled"].includes(bill.status)) throw new HttpError(409, "This bill is already settled");
  const link = linkOf(session.kind, bill.id);
  if (await tx.payment.findFirst({ where: { ...link, status: "Pending" } })) {
    throw new HttpError(409, "A transfer for this bill is waiting for review");
  }
  const paid = await tx.payment.aggregate({ where: { ...link, status: "Completed" }, _sum: { amount: true } });
  const amount = new Prisma.Decimal(bill.amount).minus(paid._sum.amount ?? 0);
  if (amount.lte(0)) throw new HttpError(409, "This bill has no outstanding balance");
  return { bill, amount };
}

export async function createDemoCheckout(resident: MobileResident, kind: BillKind, billId: string) {
  requireDemoPayments();
  const unitId = requireUnit(resident);
  const { amount } = await prisma.$transaction((tx) => outstanding(tx, { unitId, kind, billId, residentId:resident.id }));
  const token = randomBytes(32).toString("hex");
  const session = await prisma.demoPaymentSession.create({
    data: { residentId: resident.id, unitId, kind, billId, amount, tokenHash: hash(token), expiresAt: new Date(Date.now() + 15 * 60_000) },
  });
  // Fragment keeps this short-lived capability out of HTTP access logs and referrers.
  return { sessionId: session.id, checkoutPath: `/payment/demo#token=${token}`, expiresAt: session.expiresAt };
}

export async function demoSessionResult(session: DemoPaymentSession) {
  const payment = session.paymentId ? await prisma.payment.findUnique({ where: { id: session.paymentId } }) : null;
  const bill = await prisma.$transaction((tx) => billOf(tx, session.unitId, session.kind, session.billId,session.residentId));
  return {
    sessionId: session.id, status: session.status, billStatus: bill.status,
    billCode: bill.code, amount: num(session.amount), amountText: money(session.amount, await getFormatCtx()),
    transactionId: portalReference(payment?.reference), paymentId: payment?.id ?? null,
    paymentStatus: payment?.status ?? null, expiresAt: session.expiresAt, demo: true,
  };
}

/** The capability can access only one bill. Row locks make retries and double taps safe. */
export async function actOnDemoSession(token: string, action: "view" | "otp" | "confirm" | "cancel", input: { phone?: string; otp?: string } = {}) {
  requireDemoPayments();
  const result = await prisma.$transaction(async (tx) => {
    const tokenHash = hash(token);
    await tx.$queryRaw`SELECT id FROM "DemoPaymentSession" WHERE "tokenHash" = ${tokenHash} FOR UPDATE`;
    const session = await tx.demoPaymentSession.findUnique({ where: { tokenHash } });
    if (!session) throw new HttpError(404, "Checkout not found");
    const resident = await tx.resident.findUnique({ where: { id: session.residentId } });
    if (!resident?.appPassword || resident.status !== "Active" || resident.unitId !== session.unitId) {
      throw new HttpError(403, "This checkout is no longer available");
    }
    await billOf(tx,session.unitId,session.kind,session.billId,session.residentId);
    // Repeated confirmation returns the same persisted transaction, even after expiry.
    if (session.status === "Completed") return { session };
    if (session.status === "Cancelled") throw new HttpError(409, "Checkout was cancelled");
    if (session.expiresAt.getTime() <= Date.now()) throw new HttpError(410, "Checkout expired. Please start again from the bill.");
    if (action === "cancel") {
      return { session: await tx.demoPaymentSession.update({ where: { id: session.id }, data: { status: "Cancelled", otpHash: null } }) };
    }
    if (action === "view") return { session };
    if (session.attempts >= 5) throw new HttpError(429, "Too many incorrect codes. Please start a new checkout.");
    if (action === "otp") {
      const phone = normalizePhone(input.phone ?? "");
      if (!/^09\d{7,9}$/.test(phone)) throw new HttpError(400, "Enter a valid Myanmar mobile number (09 or +959)");
      if (session.otpRequestedAt && Date.now() - session.otpRequestedAt.getTime() < 15_000) {
        throw new HttpError(429, "Please wait 15 seconds before requesting another code");
      }
      const otp = String(randomInt(100000, 1000000));
      const updated = await tx.demoPaymentSession.update({ where: { id: session.id }, data: {
        phone, status: "OtpSent", otpHash: hash(`${token}:${otp}`), otpExpiresAt: new Date(Date.now() + 3 * 60_000), otpRequestedAt: new Date(),
      } });
      // Demo only: the WebView forwards this once to the app's local notification.
      return { session: updated, demoOtp: otp };
    }
    if (!session.otpHash || !session.otpExpiresAt || session.otpExpiresAt.getTime() <= Date.now()) {
      throw new HttpError(400, "Request a new code; your code has expired or was not requested");
    }
    if (hash(`${token}:${input.otp ?? ""}`) !== session.otpHash) {
      await tx.demoPaymentSession.update({ where: { id: session.id }, data: { attempts: { increment: 1 } } });
      // Return the error so the failed attempt is committed, rather than rolled back.
      return { session, error: "Incorrect code. Please try again." };
    }
    const table = session.kind === "invoice" ? Prisma.sql`"Invoice"` :
      session.kind === "maintenance-fee" ? Prisma.sql`"MaintenanceFee"` : Prisma.sql`"UtilityBill"`;
    await tx.$queryRaw(Prisma.sql`SELECT id FROM ${table} WHERE id = ${session.billId} FOR UPDATE`);
    const { amount } = await outstanding(tx, session);
    if (!amount.equals(session.amount)) throw new HttpError(409, "The bill amount changed. Please start a new checkout.");
    const method = await tx.paymentMethod.upsert({
      where: { code: portalCode },
      create: { code: portalCode, name: portalMethod, type: "Demo", status: "Active" }, update: { name: portalMethod },
    });
    const payment = await tx.payment.create({ data: {
      code: await nextCode(tx, PAYMENT_CODE_PREFIX), ...linkOf(session.kind, session.billId),
      fromMobile: true, residentId: session.residentId, paymentMethodId: method.id, amount,
      reference: randomUUID().toUpperCase(), status: "Completed",
      note: "DEMO: simulated payment from mobile app. No money moved.",
    } });
    await mobileDomainWrite(tx,"payments",{...resident,department:null},payment,"create",["payment-method-id"]);
    await billingResources.payments.afterWrite!(tx, payment);
    const updated = await tx.demoPaymentSession.update({ where: { id: session.id }, data: {
      status: "Completed", paymentId: payment.id, otpHash: null,
    } });
    return { session: updated };
  }, { timeout: 15_000 });
  if ("error" in result) throw new HttpError(400, result.error!);
  return { ...await demoSessionResult(result.session), ...("demoOtp" in result ? {
    demoOtp: result.demoOtp, otpExpiresAt: result.session.otpExpiresAt ? appISOString(result.session.otpExpiresAt) : undefined,
  } : {}) };
}
