import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appDayjs } from "../src/lib/date-time";
import { prisma } from "../src/lib/prisma";
import { currentBills, invoicedCharges, matchesMonth, requireStandaloneBill } from "../src/lib/server/invoice-bills";
import { billingResources, syncInvoiceStatus } from "../src/lib/server/resources/billing";
import { invoiceLines, visibleBills } from "../src/lib/client/invoice-items";

test("billing month uses Myanmar time and accepts numeric and written months", () => {
  const now = appDayjs("2026-11-30T18:00:00Z");
  for (const month of ["2026-12", "Dec 2026", "December 2026", "12/2026"]) assert.ok(matchesMonth(month, now));
  assert.ok(!matchesMonth("2026-11", now));
});

test("EV charges cannot be imported or added manually, while historical lines remain editable in place", { skip: !process.env.DATABASE_URL }, async () => {
  const rollback = new Error("rollback EV test");
  await assert.rejects(prisma.$transaction(async tx => {
    const unit = await tx.unit.create({ data: { code: randomUUID(), unitNumber: randomUUID() } });
    const type = await tx.utilityBillType.create({ data: { name: "EV Charging " + randomUUID(), code: randomUUID() } });
    const unitId = unit.id;
    const dueDate = new Date();
    for (const month of [appDayjs(), appDayjs().subtract(1, "month")]) {
      await tx.utilityBill.create({ data: { unitId, code: randomUUID(), amount: 50, month: month.format("YYYY-MM"), dueDate, typeId: type.id } });
    }
    const booking = await tx.amenityBooking.create({
      data: { unitId, code: randomUUID(), kind: "EVENT", room: "Basement EV Charging", status: "Approved",
        amount: 50, startAt: new Date(), bill: { create: { code: randomUUID() } } },
    });
    assert.deepEqual((await currentBills(tx, unitId)).items, []);
    await tx.amenityBooking.update({ where: { id: booking.id }, data: { room: "Event Hall" } });
    assert.deepEqual((await currentBills(tx, unitId)).items.map(item => item.sourceKey), ["bookingBill:" + booking.id]);
    const line = { description: "EV Charging Fee", quantity: 1, unitPrice: 50 };
    const def = billingResources.invoices;
    const input = def.schema.parse({ unitId, dueDate, items: [line] });
    await assert.rejects(async () => def.toData!(input, tx), /EV charging/);
    await assert.rejects(async () => def.toData!({ ...input, items: [{ ...line, description: "Booking Fee - EV Charging" }] }, tx), /EV charging/);
    const previous = await tx.invoice.create({ data: { code: randomUUID(), unitId, dueDate, amount: 50, items: { create: line } } });
    assert.equal((await def.toData!(input, tx, previous)).amount, 50);
    await assert.rejects(async () => def.toData!({ ...input, items: [line, line] }, tx, previous), /EV charging/);
    throw rollback;
  }), error => error === rollback);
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
      { ...base, code: randomUUID(), unitId: null }, { ...base, code: randomUUID(), month: now.add(1, "month").format("YYYY-MM") },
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
    await assert.rejects(save([{ description: " Maintenance   Fee ", quantity: 1, unitPrice: 100 }]), /already included/);
    await assert.rejects(save([{ description: "extra", quantity: 1, unitPrice: 10 }]), /already included/);
    assert.ok((await currentBills(tx, unitId)).blockedCharges.includes("maintenance fee"));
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

test("older charges retain their billing month and cannot be invoiced twice across months", { skip: !process.env.DATABASE_URL }, async () => {
  const rollback = new Error("rollback");
  await assert.rejects(prisma.$transaction(async tx => {
    const now = appDayjs();
    const earlier = now.subtract(14, "month");
    const unit = await tx.unit.create({ data: { code: randomUUID(), unitNumber: randomUUID() } });
    const unitId = unit.id;
    const base = { unitId, amount: 100, month: earlier.format("MMMM YYYY"), dueDate: earlier.toDate(), status: "Overdue" };
    const fee = await tx.maintenanceFee.create({ data: { ...base, code: randomUUID() } });
    const utility = await tx.utilityBill.create({ data: { ...base, code: randomUUID(), month: earlier.format("MM/YYYY") } });
    await tx.payment.create({ data: { code: randomUUID(), utilityBillId: utility.id, amount: 25, status: "Completed" } });
    const lines = (await currentBills(tx, unitId)).items;
    assert.deepEqual(lines.map(l => l.unitPrice), [100, 75]);
    assert.ok(lines.every(l => l.description.includes(earlier.format("MMM YYYY"))));
    const def = billingResources.invoices;
    const save = (issueDate: Date) => def.toData!(def.schema.parse({
      unitId, issueDate, dueDate: now.toDate(), items: invoiceLines(lines, 0),
    }), tx);
    const data = await save(earlier.toDate());
    const original = await tx.invoice.create({ data: { ...data, code: randomUUID(), dueDate: now.toDate() } });
    assert.ok((await invoicedCharges(tx, unitId, earlier)).has("maintenance fee"));
    assert.ok(!(await invoicedCharges(tx, unitId, earlier, original.id)).has("maintenance fee"));
    assert.ok(!(await invoicedCharges(tx, unitId, now)).has("maintenance fee"));
    assert.equal((await currentBills(tx, unitId)).items.length, 0);
    await assert.rejects(async () => save(now.toDate()), /already invoiced/);
    await assert.rejects(requireStandaloneBill(tx, "maintenance-fee", fee.id), /through invoice/);
    await assert.rejects(requireStandaloneBill(tx, "utility-bill", utility.id), /through invoice/);
    const next = await tx.maintenanceFee.create({ data: { ...base, month: now.format("YYYY-MM"), code: randomUUID() } });
    assert.deepEqual((await currentBills(tx, unitId)).items.map(i => i.sourceKey), ["maintenanceFee:" + next.id]);
    await tx.invoice.update({ where: { id: original.id }, data: { status: "Cancelled" } });
    assert.equal((await currentBills(tx, unitId)).items.length, 3);
    throw rollback;
  }), error => error === rollback);
});

test("past parking and late fees keep their dates and disappear after invoicing", { skip: !process.env.DATABASE_URL }, async () => {
  const rollback = new Error("rollback fees");
  await assert.rejects(prisma.$transaction(async tx => {
    const past = appDayjs().subtract(2, "month");
    const unit = await tx.unit.create({ data: { code: randomUUID(), unitNumber: randomUUID() } });
    const unitId = unit.id;
    const vehicle = await tx.vehicle.create({ data: { code: randomUUID(), unitId, plateNumber: randomUUID(), ownerName: "Test" } });
    const parking = await tx.parkingFee.create({ data: { vehicleId: vehicle.id, amount: 50, date: past.toDate(), code: randomUUID() } });
    const bill = await tx.invoice.create({ data: { unitId, code: randomUUID(), amount: 25, dueDate: past.toDate() } });
    const late = await tx.lateFee.create({ data: { invoiceId: bill.id, code: randomUUID(), amount: 5, createdAt: past.toDate() } });
    const lines = (await currentBills(tx, unitId)).items;
    assert.deepEqual(lines.map(i => i.sourceKey), ["parkingFee:" + parking.id, "lateFee:" + late.id]);
    assert.ok(lines.every(i => i.description.includes(past.format("MMM YYYY"))));
    const def = billingResources.invoices;
    const data = await def.toData!(def.schema.parse({ unitId, dueDate: new Date(), items: invoiceLines(lines, 0) }), tx);
    await tx.invoice.create({ data: { ...data, code: randomUUID(), dueDate: new Date() } });
    assert.equal((await currentBills(tx, unitId)).items.length, 0);
    throw rollback;
  }), error => error === rollback);
});
