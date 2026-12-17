import assert from "node:assert/strict";
import { test } from "node:test";
import { Prisma } from "@prisma/client";
import { menuSpecs } from "../src/lib/menu-list-specs";
import { menuSelect } from "../src/lib/server/menu-select";
import { filterMenuRows } from "../src/lib/server/menu-filter";
import { resources } from "../src/lib/server/resources";
import { menuQueries } from "../src/lib/client/menu-page";

test("all paged menus select real Prisma fields and exclude the login password", () => {
  for (const resource of Object.keys(menuSpecs)) {
    const def = resources[resource];
    const model = Prisma.dmmf.datamodel.models.find(m => m.name === def.model[0].toUpperCase() + def.model.slice(1));
    assert.ok(model, resource);
    const { select } = menuSelect(def.model, def.include);
    assert.ok(select, resource);
    for (const key of Object.keys(select)) {
      assert.ok(key === "_count" || model.fields.some(f => f.name === key), resource + "." + key);
    }
    assert.ok(!Object.hasOwn(select, "password"));
  }
});

test("matching combines phone digits, tabs, dates and displayed labels", () => {
  const base = { _raw: {}, residentType: "Owner", name: "Su Aung", phone: "09-123 456", moveInDate: "2026-12-18" };
  const rows = [{ ...base, id: "first" }, { ...base, id: "second", residentType: "Tenant" }];
  const params = new URLSearchParams({ q: "  AUNG ", phone: "91234", tab: "Owner", start: base.moveInDate, end: base.moveInDate });
  assert.deepEqual(filterMenuRows(rows, "residents", params), [rows[0]]);
  params.set("f.unit", "other");
  assert.deepEqual(filterMenuRows(rows, "residents", params), []);
});

test("utility bills sort by amount before pagination, independent of currency labels", () => {
  const rows = [{ id: "a", amount: "$100", _raw: { amount: 100 } }, { id: "b", amount: "$20", _raw: { amount: 20 } }];
  const query = new URLSearchParams({ sort: "amount", direction: "asc" });
  assert.deepEqual(filterMenuRows(rows, "utility-bills", query).map(row => row.id), ["b", "a"]);
});

test("paging and filters share metadata but never reuse a different result page", () => {
  const first = menuQueries("invoices");
  const next = menuQueries("invoices", { page: 2, filters: { resident: "A & B" } });
  assert.deepEqual(first.metadata.queryKey, next.metadata.queryKey);
  assert.notDeepEqual(first.page.queryKey, next.page.queryKey);
  assert.match(String(next.page.queryKey[2]), /page=2&f.resident=A\+%26\+B/);
});
