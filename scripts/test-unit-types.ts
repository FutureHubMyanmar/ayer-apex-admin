import assert from "node:assert/strict";
import { test } from "node:test";
import { propertyResources } from "../src/lib/server/resources/property";
import { toRaw } from "../src/lib/server/format";

const unitTypes = propertyResources["unit-types"];

test("existing create payloads remain valid with both classifications off", () => {
  const input = unitTypes.schema.parse({ name: "Studio" });
  assert.equal(input.isServiceApartment, false);
  assert.equal(input.isOffice, false);
});

test("editing one field preserves classifications omitted from the update", () => {
  const saved = { name: "Executive", isServiceApartment: true, isOffice: false };
  const update = unitTypes.schema.partial().parse({ price: 1800 });
  const merged = { ...saved, ...update };
  assert.equal(merged.isServiceApartment, true);
  assert.equal(merged.isOffice, false);
  assert.equal(update.price, 1800);
  assert.equal(Object.hasOwn(update, "isServiceApartment"), false);
});

test("classifications can be enabled and explicitly turned off", () => {
  for (const flag of ["isServiceApartment", "isOffice"]) {
    assert.equal(unitTypes.schema.partial().parse({ [flag]: true })[flag], true);
    assert.equal(unitTypes.schema.partial().parse({ [flag]: false })[flag], false);
    for (const invalid of ["false", "true", 0, 1, null]) {
      assert.equal(unitTypes.schema.partial().safeParse({ [flag]: invalid }).success, false);
    }
  }
});

test("list/detail serialization and raw edit values retain boolean classifications", () => {
  for (const flags of [
    { isServiceApartment: false, isOffice: false },
    { isServiceApartment: true, isOffice: false },
    { isServiceApartment: false, isOffice: true },
    { isServiceApartment: true, isOffice: true },
  ]) {
    const record = { id: "unit-type-1", code: "TYP-001", ...unitTypes.schema.parse({ name: "Suite", ...flags }) };
    const serialized = unitTypes.serialize(record, { symbol: "$", position: "before" });
    const raw = toRaw(record);
    for (const [flag, value] of Object.entries(flags)) {
      assert.equal(serialized[flag], value);
      assert.equal(raw[flag], value);
    }
  }
});
