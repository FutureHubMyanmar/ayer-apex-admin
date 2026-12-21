import assert from "node:assert/strict";
import test from "node:test";
import { billingResources } from "../src/lib/server/resources/billing";
import type { Tx } from "../src/lib/server/resources/types";

const bills = billingResources["entertainment-bills"];
const utility = billingResources["utility-bills"];
const late = billingResources["late-fees"];
function fixture(status: string | null, active: boolean) {
  return {
    unit: { findUnique: async ({ where, select }: any) => {
      assert.equal(where.id, "unit1");
      assert.equal(select.residents.where.status, "Active");
      return status ? { status, residents: active ? [{ id: "r1" }] : [] } : null;
    } },
    invoice: { findUnique: async () => ({ unitId: "unit1", dueDate: new Date() }) },
    utilityBillType: { findFirst: async () => ({ id: "ent", status: "Active" }), findUnique: async () => ({ name: "Water", rate: 12 }) },
  } as unknown as Tx;
}

test("Entertainment requires a unit", () => {
  const values = { amount: 100, month: "2026-12", dueDate: "2026-12-15" };
  assert.ok(bills.schema.safeParse({ ...values, unitId: "unit1" }).success);
  assert.ok(!bills.schema.safeParse(values).success);
});

for (const [status, active, message] of [
  ["Available", true, /Available/],
  ["Available", false, /This unit has no active resident/],
  ["Occupied", false, /active resident/],
  [null, false, /valid unit/],
] as const) {
  test(`Reject ${status}, active=${active}, on create and edit`, async () => {
    const tx = fixture(status, active);
    const check = (err: any) => err.status === 400 && message.test(err.details.fieldErrors.unitId[0]);
    await assert.rejects(async () => bills.toData!({ unitId: "unit1" }, tx), check);
    await assert.rejects(async () => bills.toData!({ amount: 100 }, tx, { unitId: "unit1" }), check);
    await assert.rejects(async () => bills.toData!({ unitId: "unit1" }, tx, { unitId: "other" }), check);
    await assert.rejects(async () => utility.toData!({ typeId: "water", unitId: "unit1" }, tx), check);
    await assert.rejects(async () => utility.toData!({ amount: 100 }, tx, { unitId: "unit1" }), check);
    await assert.rejects(async () => utility.toData!({ unitId: "unit1" }, tx, { unitId: "other" }), check);
    for (const key of ["maintenance-fees", "internet-bills"]) {
      const validate = billingResources[key].toData!;
      await assert.rejects(async () => validate({ unitId: "unit1" }, tx), check);
      await assert.rejects(async () => validate({ amount: 100 }, tx, { unitId: "unit1" }), check);
    }
    const invoiceError = (err: any) => err.status === 400 &&
      (status ? message : /invoice linked/).test(err.details.fieldErrors.invoiceId[0]);
    await assert.rejects(async () => late.toData!({ invoiceId: "i1", daysLate: 10 }, tx), invoiceError);
    await assert.rejects(async () => late.toData!({ amount: 100 }, tx, { invoiceId: "i1" }), invoiceError);
  });
}

test("Utility bills require a unit and still calculate meter charges for eligible units", async () => {
  const tx = fixture("Occupied", true);
  await assert.rejects(async () => utility.toData!({ typeId: "water" }, tx), /Select a valid unit/);
  const bill = await utility.toData!({ typeId: "water", unitId: "unit1", reading: 5 }, tx);
  assert.equal(bill.amount, 60);
});

test("Allow occupied units with an active resident and compute days late", async () => {
  const data = { unitId: "unit1" };
  const tx = fixture("Occupied", true);
  assert.deepEqual(await bills.toData!(data, tx), { ...data, typeId: "ent" });
  assert.deepEqual(await bills.toData!(data, tx, data), data);
  assert.deepEqual(await billingResources["internet-bills"].toData!(data, tx, data), data);
  assert.deepEqual(await billingResources["maintenance-fees"].toData!(data, tx), data);
  assert.equal((await late.toData!({ invoiceId: "i1" }, tx)).daysLate, 0);
  await assert.rejects(async () => late.toData!({ invoiceId: null }, tx), /invoice linked/);
});
