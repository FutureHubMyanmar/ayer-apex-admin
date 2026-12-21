import assert from "node:assert/strict";
import test from "node:test";
import { feeChoices, invoiceLines, selectFee } from "../src/lib/client/invoice-items";

const choices = feeChoices([
  { name: "Water", rate: "0.25", unit: "gal", status: "Active" },
  { name: "Gas", rate: 10, status: "Inactive" },
]);

test("EV charging is absent even when configured as an active utility", () => {
  const rows = feeChoices(["EV", "EV Charging", "EV Charging Fee", "Electric Vehicle Charging", "EV Charging Bills",
    "Basement EV Charger", "EV_CHARGING_FEE", "Electricity"]
    .map(name => ({ name, rate: 100, status: "Active" })));
  assert.deepEqual(rows.map(row => row.value), ["Maintenance Fee", "Parking Fee", "Late Fee", "Electricity Bill", "other"]);
});

test("maintenance follows the selected unit until a price is entered", () => {
  const item = selectFee(choices.find(c => c.value === "Maintenance Fee")!);
  assert.equal(invoiceLines([item], undefined)[0].unitPrice, "");
  assert.equal(invoiceLines([item], 500)[0].unitPrice, 500);
  assert.equal(invoiceLines([item], 700)[0].unitPrice, 700);
  const override = { ...item, useMonthlyFee: false, unitPrice: 400 };
  const saved = invoiceLines([override], 700);
  assert.deepEqual(saved, [{ description: "Maintenance Fee", quantity: 1, unitPrice: 400 }]);
  assert.deepEqual(invoiceLines(saved, 800), saved);
});

test("only active utilities supply rates and custom items keep their descriptions", () => {
  assert.ok(!choices.some(c => c.value === "Gas Bill"));
  const water = selectFee(choices.find(c => c.label === "Water Bill (gal)")!);
  const other = selectFee(choices.find(c => c.value === "other")!);
  assert.deepEqual(invoiceLines([{ ...water, quantity: 20 }, { ...other, description: " Key deposit ", unitPrice: 30 }], 500), [
    { description: "Water Bill", quantity: 20, unitPrice: 0.25 },
    { description: "Key deposit", quantity: 1, unitPrice: 30 },
  ]);
});
