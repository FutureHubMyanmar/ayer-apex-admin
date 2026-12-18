import test from "node:test";
import assert from "node:assert/strict";
import { Prisma, type PrismaClient } from "@prisma/client";
import { billingResources } from "../src/lib/server/resources/billing";
import { deliverInvoiceEmail, invoiceMessage } from "../src/lib/server/invoice-email";

test("only the mobile payment settling the invoice queues notifications for active Managers", async () => {
  const original = process.env.EMAIL_ENABLED;
  const jobs: unknown[] = [];
  let paid = 0;
  let status = "Unpaid";
  const tx = {
    invoice: {
      findUnique: async () => ({ status, amount: 100 }),
      update: async ({ data }: { data: { status: string } }) => { status = data.status; },
    },
    payment: { aggregate: async () => ({ _sum: { amount: paid } }) },
    user: { findMany: async ({ where }: { where: unknown }) => {
      assert.deepEqual(where, { status: "Active", role: { is: { name: "Manager", status: "Active" } } });
      return [{ id: "one" }, { id: "two" }];
    } },
    invoiceEmailDelivery: { createMany: async (batch: unknown) => jobs.push(batch) },
  } as unknown as PrismaClient;
  const write = billingResources.payments.afterWrite!;
  const payment = { id: "p", invoiceId: "i", fromMobile: true, status: "Completed" };
  try {
    process.env.EMAIL_ENABLED = "true";
    await write(tx, { ...payment, status: "Pending" });
    paid = 40;
    await write(tx, payment);
    assert.equal(jobs.length, 0);
    paid = 100;
    await write(tx, payment);
    await write(tx, payment, payment);
    status = "Unpaid";
    await write(tx, { ...payment, fromMobile: false });
    status = "Cancelled";
    await write(tx, payment);
    assert.deepEqual(jobs, [{
      data: ["one", "two"].map(userId => ({ userId, invoiceId: "i", paymentId: "p" })),
      skipDuplicates: true,
    }]);
  } finally {
    if (original === undefined) delete process.env.EMAIL_ENABLED;
    else process.env.EMAIL_ENABLED = original;
  }
});

test("invoice total, final payment, Myanmar time and demo disclosure", () => {
  const record = {
    createdAt: new Date("2026-12-16T10:00Z"),
    invoice: { id: "abc", unitId: "unit", issueDate: new Date("2026-12-01"), dueDate: new Date("2026-12-21"),
      items: [{ description: "Water & <Meter>", quantity: 2, unitPrice: new Prisma.Decimal(50), sourceKey: "utilityBill:w" }],
      code: "INV-001", amount: new Prisma.Decimal(100), unit: { unitNumber: "A<2>" } },
    readings: new Map([["utilityBill:w", "12 m³"]]),
    payment: { code: "PAY-001", amount: new Prisma.Decimal(60), resident: null, paymentMethod: { name: "Transfer", code: "BANK" } },
  };
  const render = () => invoiceMessage(record, "https://example.org", { symbol: "MMK", position: "after" });
  const msg = render();
  assert.match(msg.html, /A&lt;2&gt;/);
  assert.match(msg.html, /Water &amp; &lt;Meter&gt;/);
  assert.match(msg.html, /12 m³/);
  assert.match(msg.text, /2 × 50\.00 MMK = 100\.00 MMK/);
  assert.match(msg.text, /Invoice total: 100\.00 MMK/);
  assert.match(msg.text, /Final payment: 60\.00 MMK/);
  assert.match(msg.text, /04:30 PM/);
  assert.ok(msg.text.includes("/dashboard/billing/invoice/abc"));
  record.payment.paymentMethod.code = "DEMO-PORTAL";
  assert.match(render().subject, /Demo/);
  assert.match(render().text, /No money was transferred/);
});

test("recheck Manager role and payment before delivery", async () => {
  const states: string[] = [];
  const queue = {
    findFirst: async ({ where }: { where: any }) => {
      if (!where.invoiceId) return { invoiceId: "i", paymentId: "p", userId: "u", status: "PENDING", attempts: 0 };
      assert.equal(where.user.is.role.is.name, "Manager");
      assert.equal(where.invoice.status, "Paid");
      assert.deepEqual(where.payment, { invoiceId: "i", fromMobile: true, status: "Completed" });
      return null;
    },
    updateMany: async ({ data }: { data: { status: string } }) => { states.push(data.status); return { count: 1 }; },
  };
  await deliverInvoiceEmail({ invoiceEmailDelivery: queue } as unknown as PrismaClient, async () => assert.fail());
  assert.deepEqual(states, ["PROCESSING", "SKIPPED"]);
});
