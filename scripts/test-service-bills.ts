import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { appDayjs } from "../src/lib/date-time";
import { prisma } from "../src/lib/prisma";
import { forms } from "../src/lib/client/fields";
import { currentBills } from "../src/lib/server/invoice-bills";
import { billingResources } from "../src/lib/server/resources/billing";

const services = ["internet-bills", "entertainment-bills"];

test("monthly service bills require a unit and positive amount and ignore meter and type overrides", () => {
  for (const key of services) {
    const { schema } = billingResources[key];
    const input = { unitId: "unit", amount: 100, month: "2026-12", dueDate: "2026-12-31" };
    assert.deepEqual(forms[key].fields.map(field => field.name), Object.keys(schema.shape));
    assert.equal(schema.safeParse({ ...input, amount: 0 }).success, false);
    assert.equal(schema.safeParse({ ...input, month: "2026-13" }).success, false);
    assert.equal(schema.safeParse({ ...input, month: "December 2026" }).success, true);
    assert.equal(schema.safeParse({ ...input, unitId: "" }).success, false);
    assert.deepEqual(schema.partial().parse({ reading: 8, typeId: "override" }), {});
    assert.equal(schema.parse(input).status, "Unpaid");
  }
});

test("service bills stay separate and enter invoices and payments once", { skip: !process.env.DATABASE_URL }, async () => {
  const rollback = new Error("rollback service bill test");
  await assert.rejects(prisma.$transaction(async tx => {
    const unit = await tx.unit.create({ data: { code: randomUUID(), unitNumber: randomUUID() } });
    const now = appDayjs();
    const ids: string[] = [];
    for (const key of services) {
      const def = billingResources[key];
      const input = def.schema.parse({ unitId: unit.id, amount: 100, month: now.format("YYYY-MM"), dueDate: now.toDate() });
      const data = await def.toData!(input, tx);
      const bill = await tx.utilityBill.create({ data: {
        code: randomUUID(), typeId: data.typeId, unitId: data.unitId, month: data.month,
        dueDate: data.dueDate, amount: data.amount, status: data.status,
      } });
      ids.push(bill.id);
    }
    for (const [i, key] of services.entries()) {
      const rows = await tx.utilityBill.findMany({ where: { unitId: unit.id, ...billingResources[key].where } });
      assert.deepEqual(rows.map(row => row.id), [ids[i]]);
    }
    const snapshot = await currentBills(tx, unit.id, now);
    assert.deepEqual(snapshot.items.map(item => item.sourceKey).sort(), ids.map(id => "utilityBill:" + id).sort());
    const payment = await tx.payment.create({ data: {
      code: randomUUID(), utilityBillId: ids[0], amount: 100, date: now.toDate(), status: "Completed",
    } });
    await billingResources.payments.afterWrite!(tx, payment, null);
    assert.equal((await tx.utilityBill.findUniqueOrThrow({ where: { id: ids[0] } })).status, "Paid");
    assert.deepEqual((await currentBills(tx, unit.id, now)).items.map(item => item.sourceKey), ["utilityBill:" + ids[1]]);
    throw rollback;
  }), error => error === rollback);
});
