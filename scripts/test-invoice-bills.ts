import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appDayjs } from "../src/lib/date-time";
import { prisma } from "../src/lib/prisma";
import { currentBills, matchesMonth, requireStandaloneBill } from "../src/lib/server/invoice-bills";
import { billingResources, syncInvoiceStatus } from "../src/lib/server/resources/billing";
import { invoiceLines, visibleBills } from "../src/lib/client/invoice-items";

test("billing month uses Myanmar time and accepts numeric and written months", () => {
  const now = appDayjs("2026-11-30T18:00:00Z");
  for (const month of ["2026-12", "Dec 2026", "December 2026", "12/2026"]) assert.ok(matchesMonth(month, now));
  assert.ok(!matchesMonth("2026-11", now));
});

test("unit bill import, invoice validation, settlement and reversal", { skip: !process.env.DATABASE_URL }, async () => {
  const rollback = new Error("test rollback");
  await assert.rejects(prisma.$transaction(async tx => {
    const now = appDayjs();
    const unit = await tx.unit.create({ data: { code: randomUUID(), unitNumber: randomUUID() } });
    const unitId = unit.id;
    const resident = await tx.resident.create({ data: { code: randomUUID(), name: "Test", unitId } });
    const base = { unitId, month: now.format("YYYY-MM"), dueDate: now.add(1, "month").toDate(), amount: 100 };
    const fee = await tx.maintenanceFee.create({ data: { ...base, code: randomUUID() } });
    await tx.maintenanceFee.createMany({ data: [
      { ...base, code: randomUUID(), status: "Paid" }, { ...base, code: randomUUID(), status: "Cancelled" },
      { ...base, code: randomUUID(), unitId: null }, { ...base, code: randomUUID(), month: now.subtract(1, "month").format("YYYY-MM") },
    ] });
    const utility = await tx.utilityBill.create({ data: { ...base, code: randomUUID(), month: now.format("MMMM YYYY") } });
    const pending = await tx.utilityBill.create({ data: { ...base, code: randomUUID() } });
    await tx.payment.createMany({ data: [
      { code: randomUUID(), amount: 30, utilityBillId: utility.id, status: "Completed" },
      { code: randomUUID(), amount: 100, utilityBillId: pending.id, status: "Pending" },
    ] });
    const snapshot = { ...await currentBills(tx, unitId), residents: [] };
    const lines = visibleBills(snapshot, resident.id);
    assert.deepEqual(lines.map(l => l.unitPrice), [100, 70]);
    assert.equal(visibleBills(snapshot, resident.id, [lines[0].sourceKey!]).length, 1);
    const items = invoiceLines([...lines, { description: "Extra", quantity: 2, unitPrice: 10 }], 0);
    const def = billingResources.invoices;
    const save = async (rows: typeof items) => def.toData!(def.schema.parse({ unitId, dueDate: base.dueDate, items: rows }), tx);
    await assert.rejects(save([items[0], items[0]]), /bill changed/);
    await assert.rejects(save([{ ...items[0], unitPrice: 1 }]), /bill changed/);
    const data = await save(items);
    assert.equal(data.amount, 190);
    assert.equal(data.residentId, resident.id);
    const invoice = await tx.invoice.create({ data: { ...data, code: randomUUID(), dueDate: base.dueDate } });
    assert.equal((await currentBills(tx, unitId)).items.length, 0);
    await assert.rejects(save(items), /already invoiced/);
    await assert.rejects(requireStandaloneBill(tx, "maintenance-fee", fee.id), /through invoice/);
    const payment = await tx.payment.create({ data: { code: randomUUID(), amount: 190, invoiceId: invoice.id, status: "Completed" } });
    await syncInvoiceStatus(tx, invoice.id);
    assert.equal((await tx.utilityBill.findUniqueOrThrow({ where: { id: utility.id } })).status, "Paid");
    await tx.payment.delete({ where: { id: payment.id } });
    await syncInvoiceStatus(tx, invoice.id);
    assert.equal((await tx.maintenanceFee.findUniqueOrThrow({ where: { id: fee.id } })).status, "Unpaid");
    await tx.invoice.update({ where: { id: invoice.id }, data: { status: "Cancelled" } });
    assert.equal((await currentBills(tx, unitId)).items.length, 2);
    throw rollback;
  }, { timeout: 15000 }), error => error === rollback);
});
