import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { loadEnvConfig } from "@next/env";
import { prisma } from "../src/lib/prisma";
import { createDemoCheckout, actOnDemoSession } from "../src/lib/server/demo-payments";
import { issueToken, requireResident } from "../src/lib/server/mobile-auth";
import { unitBills } from "../src/lib/server/mobile-bills";
import { billingResources } from "../src/lib/server/resources/billing";
import { createRecord } from "../src/lib/server/crud";
import { POST as createCheckoutHandler } from "../src/app/api/mobile/payment-portal/route";
import { GET as checkoutStatusHandler } from "../src/app/api/mobile/payment-portal/[id]/route";
import { POST as portalActionHandler } from "../src/app/api/payment/demo/route";
import { GET as paymentMethods } from "../src/app/api/mobile/payment-methods/route";
import { POST as submitTransfer } from "../src/app/api/mobile/payments/route";

loadEnvConfig(process.cwd());
// An explicit test target can override the local .env database.
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.DEMO_PAYMENT_PORTAL_ENABLED = "true";

async function overHttp(req: Request, path = new URL(req.url).pathname) {
  return fetch(`${process.env.TEST_PAYMENT_ORIGIN}${path}`, {
    method: req.method, headers: req.headers,
    ...(req.method === "GET" ? {} : { body: await req.text() }),
  });
}
const createCheckout = (req: Request) => process.env.TEST_PAYMENT_ORIGIN ? overHttp(req) : createCheckoutHandler(req);
const portalAction = (req: Request) => process.env.TEST_PAYMENT_ORIGIN ? overHttp(req) : portalActionHandler(req);
const checkoutStatus = (req: Request, ctx: { params: { id: string } }) => process.env.TEST_PAYMENT_ORIGIN
  ? overHttp(req, `/api/mobile/payment-portal/${ctx.params.id}`) : checkoutStatusHandler(req, { params: Promise.resolve(ctx.params) });

const request = (path: string, body?: unknown, bearer?: string) => new Request(`http://localhost:3000${path}`, {
  method: body ? "POST" : "GET",
  headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
});
const tokenOf = (checkout: { checkoutPath: string }) => new URLSearchParams(checkout.checkoutPath.split("#")[1]).get("token")!;
const httpError = (status: number) => (error: unknown) => (error as { status?: number }).status === status;

test("only portal payments display legacy references without the test prefix", () => {
  const record = { reference: "DEMO-ABCD-BB82", amount: 72000, fromMobile: true };
  const ctx = { symbol: "Ks", position: "after" } as const;
  const portal = billingResources.payments.serialize({ ...record, paymentMethod: { code: "DEMO-PORTAL", name: "FuturePay (Demo)" } }, ctx);
  assert.equal(portal.method, "AYA Pay");
  assert.equal(portal.reference, "ABCD-BB82");
  assert.equal(portal.simulated, true);
  const transfer = billingResources.payments.serialize({ ...record, paymentMethod: { code: "MANUAL", name: "Bank transfer" } }, ctx);
  assert.equal(transfer.method, "Bank transfer");
  assert.equal(transfer.reference, record.reference);
  assert.equal(transfer.simulated, false);
});

test("demo checkout against PostgreSQL (temporary fixtures are removed)", async (t) => {
  const run = `PORTAL-TEST-${randomUUID()}`;
  let residentId: string | undefined;
  let unitId: string | undefined;
  let manualMethodId: string | undefined;
  const paymentCodePattern = new RegExp(`^PAY-${new Date().getFullYear()}-\\d{3,}$`);
  const methodExisted = await prisma.paymentMethod.findUnique({ where: { code: "DEMO-PORTAL" } });
  try {
    const unit = await prisma.unit.create({ data: { code: run, unitNumber: run } });
    unitId = unit.id;
    const resident = await prisma.resident.create({ data: { code: run, name: "Demo portal automated test", unitId, appPassword: "test-fixture-hash" } });
    residentId = resident.id;
    const bearer = issueToken(resident.id, resident.appPassword!);
    const mobileResident = await requireResident(request("/api/mobile/bills", undefined, bearer));
    const bill = async (suffix: string, amount = 1000) => prisma.invoice.create({ data: {
      code: `${run}-${suffix}`, unitId, residentId, amount, dueDate: new Date(),
      items: { create: { description: "Automated demo test", quantity: 1, unitPrice: amount } },
    } });

    await t.test("authentication, ownership and malformed capabilities", async () => {
      const invoice = await bill("ownership");
      const unauthorized = await createCheckout(request("/api/mobile/payment-portal", { kind: "invoice", billId: invoice.id }));
      assert.equal(unauthorized.status, 401);
      await assert.rejects(createDemoCheckout({ ...mobileResident, unitId: "another-unit" }, "invoice", invoice.id), httpError(404));
      const malformed = await portalAction(request("/api/payment/demo", { token: "invalid", action: "view" }));
      assert.equal(malformed.status, 400);
      await assert.rejects(actOnDemoSession("0".repeat(64), "view"), httpError(404));
    });

    await t.test("phone → OTP → paid, server reference, admin/mobile data and duplicate confirmation", async () => {
      const invoice = await bill("success");
      const response = await createCheckout(request("/api/mobile/payment-portal", { kind: "invoice", billId: invoice.id }, bearer));
      assert.equal(response.status, 201);
      const checkout = await response.json();
      const token = tokenOf(checkout);
      await assert.rejects(actOnDemoSession(token, "confirm", { otp: "123456" }), httpError(400));
      await assert.rejects(actOnDemoSession(token, "otp", { phone: "bad phone" }), httpError(400));
      const otpResponse = await portalAction(request("/api/payment/demo", { token, action: "otp", phone: "09123456789" }));
      assert.equal(otpResponse.status, 200);
      const otpData = await otpResponse.json();
      assert.match(otpData.demoOtp, /^\d{6}$/);
      assert.ok(Date.parse(otpData.otpExpiresAt) > Date.now());
      assert.ok(Date.parse(otpData.otpExpiresAt) <= Date.now() + 3 * 60_000);
      const sessionView = await actOnDemoSession(token, "view");
      assert.equal('demoOtp' in sessionView, false);
      assert.equal('otpExpiresAt' in sessionView, false);
      await assert.rejects(actOnDemoSession(token, "confirm", { otp: "000000" }), httpError(400));
      const results = await Promise.all(Array.from({ length: 4 }, async () => {
        const confirmed = await portalAction(request("/api/payment/demo", { token, action: "confirm", otp: otpData.demoOtp }));
        assert.equal(confirmed.status, 200);
        return confirmed.json();
      }));
      assert.equal(new Set(results.map((r) => r.transactionId)).size, 1);
      assert.match(results[0].transactionId!, /^[0-9A-F]{8}-[0-9A-F]{4}-4[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/);
      assert.equal(results[0].billStatus, "Paid");
      assert.equal(await prisma.payment.count({ where: { invoiceId: invoice.id } }), 1);
      const saved = await prisma.payment.findFirstOrThrow({ where: { invoiceId: invoice.id }, include: billingResources.payments.include as any });
      assert.match(saved.code, paymentCodePattern);
      const admin = billingResources.payments.serialize(saved, { symbol: "MMK", position: "after" });
      assert.equal(admin.status, "Completed");
      assert.equal(admin.method, "AYA Pay");
      assert.equal(admin.simulated, true);
      assert.equal(admin.reference, results[0].transactionId);
      assert.match(admin.note, /DEMO/);
      assert.equal((await unitBills(unit.id,resident)).bills.find((b) => b.id === invoice.id)?.status, "Paid");
      const status = await checkoutStatus(request("/api/mobile/payment-portal/id", undefined, bearer), { params: { id: checkout.sessionId } });
      assert.equal(status.status, 200);
      assert.equal((await status.json()).transactionId, results[0].transactionId);
      const other = await checkoutStatus(request("/api/mobile/payment-portal/id", undefined, bearer), { params: { id: "someone-elses-session" } });
      assert.equal(other.status, 404);
    });

    await t.test("admin and mobile transfer payments share the yearly payment sequence", async () => {
      const adminBill = await bill("admin-code");
      const adminPayment = await createRecord(billingResources.payments, {
        invoiceId: adminBill.id, residentId, amount: 1000, status: "Completed",
      }, {
        user: { id: "payment-test-admin", name: "Payment test", role: "Super Admin" }, expires: new Date(Date.now() + 60_000).toISOString(),
      });
      assert.match(adminPayment.code, paymentCodePattern);

      const method = await prisma.paymentMethod.create({ data: { code: `${run}-manual`, name: "Test bank transfer", type: "Bank Transfer", status: "Active" } });
      manualMethodId = method.id;
      const mobileBill = await bill("mobile-code");
      const form = new FormData();
      for (const [key, value] of Object.entries({ kind: "invoice", billId: mobileBill.id, paymentMethodId: method.id, reference: `${run}-transfer` })) form.set(key, value);
      const response = await submitTransfer(new Request("http://localhost:3000/api/mobile/payments", {
        method: "POST", headers: { Authorization: `Bearer ${bearer}` }, body: form,
      }));
      assert.equal(response.status, 201);
      const mobilePayment = await response.json();
      assert.match(mobilePayment.code, paymentCodePattern);
      assert.ok(Number(mobilePayment.code.split("-").at(-1)) > Number(adminPayment.code.split("-").at(-1)));
      assert.equal(mobilePayment.status, "Pending");
    });

    await t.test("concurrent independent sessions cannot pay the same bill twice", async () => {
      const invoice = await bill("race");
      const sessions = await Promise.all([createDemoCheckout(mobileResident, "invoice", invoice.id), createDemoCheckout(mobileResident, "invoice", invoice.id)]);
      const tokens = sessions.map(tokenOf);
      const codes = await Promise.all(tokens.map((token) => actOnDemoSession(token, "otp", { phone: "09123456789" })));
      const results = await Promise.allSettled(tokens.map((token, index) => actOnDemoSession(token, "confirm", { otp: codes[index].demoOtp })));
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(await prisma.payment.count({ where: { invoiceId: invoice.id } }), 1);
    });

    await t.test("demo method is excluded from manual transfer reporting", async () => {
      const demoMethod = await prisma.paymentMethod.findUniqueOrThrow({ where: { code: "DEMO-PORTAL" } });
      const response = await paymentMethods(request("/api/mobile/payment-methods", undefined, bearer));
      assert.equal(response.status, 200);
      assert.equal((await response.json()).some((method: { id: string }) => method.id === demoMethod.id), false);
      const invoice = await bill("manual-demo");
      const form = new FormData();
      for (const [key, value] of Object.entries({ kind: "invoice", billId: invoice.id, paymentMethodId: demoMethod.id, reference: "simulated" })) form.set(key, value);
      const transfer = await submitTransfer(new Request("http://localhost:3000/api/mobile/payments", {
        method: "POST", headers: { Authorization: `Bearer ${bearer}` }, body: form,
      }));
      assert.equal(transfer.status, 400);
      assert.equal(await prisma.payment.count({ where: { invoiceId: invoice.id } }), 0);
    });

    await t.test("cancelled and expired sessions never settle the bill", async () => {
      const invoice = await bill("cancel");
      const checkout = await createDemoCheckout(mobileResident, "invoice", invoice.id);
      const token = tokenOf(checkout);
      await actOnDemoSession(token, "cancel");
      await assert.rejects(actOnDemoSession(token, "otp", { phone: "09123456789" }), httpError(409));
      const expired = await createDemoCheckout(mobileResident, "invoice", invoice.id);
      await prisma.demoPaymentSession.update({ where: { id: expired.sessionId }, data: { expiresAt: new Date(0) } });
      await assert.rejects(actOnDemoSession(tokenOf(expired), "view"), httpError(410));
      assert.equal((await prisma.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).status, "Unpaid");
      assert.equal(await prisma.payment.count({ where: { invoiceId: invoice.id } }), 0);
    });

    await t.test("wrong OTP limits are persisted; expired OTP cannot confirm", async () => {
      const invoice = await bill("otp");
      const checkout = await createDemoCheckout(mobileResident, "invoice", invoice.id);
      const token = tokenOf(checkout);
      const sent = await actOnDemoSession(token, "otp", { phone: "+959123456789" });
      for (let attempt = 0; attempt < 5; attempt++) await assert.rejects(actOnDemoSession(token, "confirm", { otp: "000000" }), httpError(400));
      assert.equal((await prisma.demoPaymentSession.findUniqueOrThrow({ where: { id: checkout.sessionId } })).attempts, 5);
      await assert.rejects(actOnDemoSession(token, "confirm", { otp: sent.demoOtp }), httpError(429));
      const expired = await createDemoCheckout(mobileResident, "invoice", invoice.id);
      const otp = await actOnDemoSession(tokenOf(expired), "otp", { phone: "09123456789" });
      await prisma.demoPaymentSession.update({ where: { id: expired.sessionId }, data: { otpExpiresAt: new Date(0) } });
      await assert.rejects(actOnDemoSession(tokenOf(expired), "confirm", { otp: otp.demoOtp }), httpError(400));
    });

    await t.test("partial invoices charge remaining balance; pending transfers block checkout", async () => {
      const invoice = await bill("partial");
      await prisma.payment.create({ data: { code: `${run}-partial`, invoiceId: invoice.id, residentId, amount: 400, status: "Completed" } });
      const checkout = await createDemoCheckout(mobileResident, "invoice", invoice.id);
      const token = tokenOf(checkout);
      const otp = await actOnDemoSession(token, "otp", { phone: "09123456789" });
      const paid = await actOnDemoSession(token, "confirm", { otp: otp.demoOtp });
      assert.equal(paid.amount, 600);
      assert.equal(paid.billStatus, "Paid");
      const pending = await bill("pending");
      await prisma.payment.create({ data: { code: `${run}-pending`, invoiceId: pending.id, residentId, amount: 1000, status: "Pending" } });
      await assert.rejects(createDemoCheckout(mobileResident, "invoice", pending.id), httpError(409));
      const changed = await bill("changed");
      const stale = await createDemoCheckout(mobileResident, "invoice", changed.id);
      const code = await actOnDemoSession(tokenOf(stale), "otp", { phone: "09123456789" });
      await prisma.invoice.update({ where: { id: changed.id }, data: { amount: 2000 } });
      await assert.rejects(actOnDemoSession(tokenOf(stale), "confirm", { otp: code.demoOtp }), httpError(409));
    });

    await t.test("maintenance fees and utility bills also become Paid", async () => {
      const fee = await prisma.maintenanceFee.create({ data: { code: run, unitId, amount: 1200, month: "Demo", dueDate: new Date() } });
      const utility = await prisma.utilityBill.create({ data: { code: run, unitId, amount: 1500, month: "Demo", dueDate: new Date() } });
      for (const [kind, billId] of [["maintenance-fee", fee.id], ["utility-bill", utility.id]] as const) {
        const checkout = await createDemoCheckout(mobileResident, kind, billId);
        const token = tokenOf(checkout);
        const otp = await actOnDemoSession(token, "otp", { phone: "09123456789" });
        assert.equal((await actOnDemoSession(token, "confirm", { otp: otp.demoOtp })).billStatus, "Paid");
      }
    });

    await t.test("disabled simulator rejects checkout and existing capabilities", async () => {
      process.env.DEMO_PAYMENT_PORTAL_ENABLED = "false";
      try { await assert.rejects(actOnDemoSession("0".repeat(64), "view"), httpError(404)); }
      finally { process.env.DEMO_PAYMENT_PORTAL_ENABLED = "true"; }
    });
  } finally {
    if (residentId) {
      await prisma.demoPaymentSession.deleteMany({ where: { residentId } });
      await prisma.payment.deleteMany({ where: { residentId } });
    }
    if (unitId) {
      await prisma.invoice.deleteMany({ where: { unitId } });
      await prisma.maintenanceFee.deleteMany({ where: { unitId } });
      await prisma.utilityBill.deleteMany({ where: { unitId } });
    }
    if (residentId) await prisma.resident.delete({ where: { id: residentId } });
    if (unitId) await prisma.unit.delete({ where: { id: unitId } });
    if (manualMethodId) await prisma.paymentMethod.delete({ where: { id: manualMethodId } });
    if (!methodExisted) await prisma.paymentMethod.deleteMany({ where: { code: "DEMO-PORTAL", payments: { none: {} } } });
    await prisma.$disconnect();
  }
});
